import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const backendDirectory = fileURLToPath(new URL("..", import.meta.url));
const storePath = process.env.DATA_FILE
  ? resolve(backendDirectory, process.env.DATA_FILE)
  : resolve(backendDirectory, "data/records.json");

let pool;
let writeQueue = Promise.resolve();

async function readJsonStore() {
  try {
    const parsed = JSON.parse(await readFile(storePath, "utf8"));
    return {
      selections: Array.isArray(parsed.selections) ? parsed.selections : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      users: Array.isArray(parsed.users) ? parsed.users : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : [],
    };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { selections: [], orders: [], users: [], inquiries: [], blogPosts: [] };
  }
}

export async function initializeStore() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("DATABASE_URL is required in production; refusing to use ephemeral JSON storage.");
    }
    return;
  }

  pool = new Pool({
    connectionString,
    max: Number(process.env.DB_POOL_MAX) || 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: "guestpost-pro-api",
  });
  pool.on("error", (error) => console.error("Unexpected idle PostgreSQL client error:", error.message));

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS marketplace_selections (
        id UUID PRIMARY KEY,
        owner_id UUID NOT NULL,
        value JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE UNIQUE INDEX IF NOT EXISTS marketplace_selections_owner_domain_uidx
        ON marketplace_selections (owner_id, lower(value->>'domain'));
      CREATE TABLE IF NOT EXISTS marketplace_orders (
        id UUID PRIMARY KEY,
        owner_id UUID NOT NULL,
        idempotency_key TEXT NOT NULL,
        value JSONB NOT NULL,
        payment JSONB,
        fulfillment_status TEXT NOT NULL DEFAULT 'pending',
        completion_message TEXT NOT NULL DEFAULT '',
        completed_at TIMESTAMPTZ,
        completion_email_sent_at TIMESTAMPTZ,
        completion_links JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (owner_id, idempotency_key)
      );
      CREATE TABLE IF NOT EXISTS customer_accounts (
        id UUID PRIMARY KEY,
        email TEXT NOT NULL,
        full_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        email_verified_at TIMESTAMPTZ,
        verification_token_hash TEXT,
        verification_expires_at TIMESTAMPTZ,
        password_reset_token_hash TEXT,
        password_reset_expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS contact_inquiries (
        id UUID PRIMARY KEY,
        name TEXT NOT NULL,
        subject TEXT NOT NULL,
        email TEXT NOT NULL,
        message TEXT NOT NULL,
        notification_email_sent_at TIMESTAMPTZ,
        notification_email_error TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS blog_posts (
        id UUID PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        value JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS blog_posts_published_idx ON blog_posts ((value->>'status'), (value->>'publishedAt') DESC);
      ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS notification_email_sent_at TIMESTAMPTZ;
      ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS notification_email_error TEXT NOT NULL DEFAULT '';
      ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS password_reset_token_hash TEXT;
      ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS password_reset_expires_at TIMESTAMPTZ;
      CREATE INDEX IF NOT EXISTS contact_inquiries_created_idx ON contact_inquiries (created_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS customer_accounts_email_uidx ON customer_accounts (lower(email));
      ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS fulfillment_status TEXT NOT NULL DEFAULT 'pending';
      ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS completion_message TEXT NOT NULL DEFAULT '';
      ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
      ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS completion_email_sent_at TIMESTAMPTZ;
      ALTER TABLE marketplace_orders ADD COLUMN IF NOT EXISTS completion_links JSONB NOT NULL DEFAULT '[]'::jsonb;
      CREATE INDEX IF NOT EXISTS marketplace_orders_payment_reference_idx
        ON marketplace_orders ((payment->>'provider'), (payment->>'reference'));
      CREATE INDEX IF NOT EXISTS marketplace_orders_owner_created_idx
        ON marketplace_orders (owner_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS marketplace_orders_fulfillment_idx
        ON marketplace_orders (fulfillment_status, created_at DESC);
    `);
    await importLocalJsonIfDatabaseEmpty();
    console.log("PostgreSQL storage ready.");
  } catch (error) {
    await pool.end();
    pool = undefined;
    throw error;
  }
}

async function readPostgresStore(client = pool) {
  const [selections, orders, blogPosts] = await Promise.all([
    client.query("SELECT id, owner_id, value FROM marketplace_selections ORDER BY created_at"),
    client.query("SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at FROM marketplace_orders ORDER BY created_at"),
    client.query("SELECT id, slug, value FROM blog_posts ORDER BY created_at"),
  ]);
  return {
    selections: selections.rows.map((row) => ({ id: row.id, ownerId: row.owner_id, value: row.value })),
    orders: orders.rows.map((row) => ({
      id: row.id,
      ownerId: row.owner_id,
      idempotencyKey: row.idempotency_key,
      value: row.value,
      ...(row.payment == null ? {} : { payment: row.payment }),
      fulfillmentStatus: row.fulfillment_status ?? "pending",
      completionMessage: row.completion_message ?? "",
      completedAt: row.completed_at?.toISOString() ?? null,
      completionEmailSentAt: row.completion_email_sent_at?.toISOString() ?? null,
      completionLinks: row.completion_links ?? [],
      createdAt: row.created_at.toISOString(),
    })),
    blogPosts: blogPosts.rows.map((row) => ({ id: row.id, slug: row.slug, ...row.value })),
  };
}

function mapSelectionRow(row) {
  return { id: row.id, ownerId: row.owner_id, value: row.value };
}

function mapOrderRow(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    idempotencyKey: row.idempotency_key,
    value: row.value,
    ...(row.payment == null ? {} : { payment: row.payment }),
    fulfillmentStatus: row.fulfillment_status ?? "pending",
    completionMessage: row.completion_message ?? "",
    completedAt: row.completed_at?.toISOString() ?? null,
    completionEmailSentAt: row.completion_email_sent_at?.toISOString() ?? null,
    completionLinks: row.completion_links ?? [],
    createdAt: row.created_at.toISOString(),
  };
}

async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function writePostgresStore(client, store) {
  const selectionIds = store.selections.map((record) => record.id);
  const orderIds = store.orders.map((record) => record.id);
  const blogPostIds = (store.blogPosts ?? []).map((record) => record.id);
  await client.query("DELETE FROM marketplace_selections WHERE NOT (id = ANY($1::uuid[]))", [selectionIds]);
  await client.query("DELETE FROM marketplace_orders WHERE NOT (id = ANY($1::uuid[]))", [orderIds]);
  await client.query("DELETE FROM blog_posts WHERE NOT (id = ANY($1::uuid[]))", [blogPostIds]);

  for (const record of store.selections) {
    await client.query(`
      INSERT INTO marketplace_selections (id, owner_id, value)
      VALUES ($1, $2, $3::jsonb)
      ON CONFLICT (id) DO UPDATE SET owner_id = EXCLUDED.owner_id, value = EXCLUDED.value
      WHERE marketplace_selections.owner_id IS DISTINCT FROM EXCLUDED.owner_id
        OR marketplace_selections.value IS DISTINCT FROM EXCLUDED.value
    `, [record.id, record.ownerId, JSON.stringify(record.value)]);
  }
  for (const record of store.orders) {
    await client.query(`
      INSERT INTO marketplace_orders (id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at)
      VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10::jsonb, $11)
      ON CONFLICT (id) DO UPDATE SET
        owner_id = EXCLUDED.owner_id,
        idempotency_key = EXCLUDED.idempotency_key,
        value = EXCLUDED.value,
        payment = EXCLUDED.payment,
        fulfillment_status = EXCLUDED.fulfillment_status,
        completion_message = EXCLUDED.completion_message,
        completed_at = EXCLUDED.completed_at,
        completion_email_sent_at = EXCLUDED.completion_email_sent_at,
        completion_links = EXCLUDED.completion_links
      WHERE marketplace_orders.owner_id IS DISTINCT FROM EXCLUDED.owner_id
        OR marketplace_orders.idempotency_key IS DISTINCT FROM EXCLUDED.idempotency_key
        OR marketplace_orders.value IS DISTINCT FROM EXCLUDED.value
        OR marketplace_orders.payment IS DISTINCT FROM EXCLUDED.payment
        OR marketplace_orders.fulfillment_status IS DISTINCT FROM EXCLUDED.fulfillment_status
        OR marketplace_orders.completion_message IS DISTINCT FROM EXCLUDED.completion_message
        OR marketplace_orders.completed_at IS DISTINCT FROM EXCLUDED.completed_at
        OR marketplace_orders.completion_email_sent_at IS DISTINCT FROM EXCLUDED.completion_email_sent_at
        OR marketplace_orders.completion_links IS DISTINCT FROM EXCLUDED.completion_links
    `, [record.id, record.ownerId, record.idempotencyKey ?? randomUUID(), JSON.stringify(record.value), record.payment == null ? null : JSON.stringify(record.payment), record.fulfillmentStatus ?? "pending", record.completionMessage ?? "", record.completedAt ?? null, record.completionEmailSentAt ?? null, JSON.stringify(record.completionLinks ?? []), record.createdAt ?? new Date().toISOString()]);
  }
  for (const post of store.blogPosts ?? []) {
    const { id, slug, ...value } = post;
    await client.query(`
      INSERT INTO blog_posts (id, slug, value, created_at, updated_at)
      VALUES ($1, $2, $3::jsonb, $4, $5)
      ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
      WHERE blog_posts.slug IS DISTINCT FROM EXCLUDED.slug OR blog_posts.value IS DISTINCT FROM EXCLUDED.value
    `, [id, slug, JSON.stringify(value), post.createdAt ?? new Date().toISOString(), post.updatedAt ?? new Date().toISOString()]);
  }
}

async function importLocalJsonIfDatabaseEmpty() {
  const legacy = await readJsonStore();
  if (!legacy.selections.length && !legacy.orders.length && !legacy.blogPosts?.length) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(58492, 1)");
    const result = await client.query(`
      SELECT
        (SELECT count(*) FROM marketplace_selections) AS selections,
        (SELECT count(*) FROM marketplace_orders) AS orders,
        (SELECT count(*) FROM blog_posts) AS blog_posts
    `);
    if (Number(result.rows[0].selections) || Number(result.rows[0].orders) || Number(result.rows[0].blog_posts)) {
      await client.query("COMMIT");
      return;
    }
    await writePostgresStore(client, legacy);
    await client.query("COMMIT");
    console.log("Imported existing JSON marketplace records into PostgreSQL.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateStore(update) {
  let result;
  const operation = writeQueue.then(async () => {
    if (!pool) {
      const store = await readJsonStore();
      result = update(store);
      const temporaryPath = `${storePath}.${randomUUID()}.tmp`;
      await mkdir(dirname(storePath), { recursive: true });
      await writeFile(temporaryPath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
      await rename(temporaryPath, storePath);
      return;
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Current route callbacks mutate a small shared snapshot. This lock keeps
      // that compatibility layer safe across multiple Render API instances.
      await client.query("SELECT pg_advisory_xact_lock(58492, 1)");
      const store = await readPostgresStore(client);
      result = update(store);
      await writePostgresStore(client, store);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
  writeQueue = operation.catch(() => {});
  await operation;
  return result;
}

export async function getStore() {
  await writeQueue;
  if (!pool) return readJsonStore();
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const store = await readPostgresStore(client);
    await client.query("COMMIT");
    return store;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function mapCustomerRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name ?? row.fullName,
    passwordHash: row.password_hash ?? row.passwordHash,
    emailVerifiedAt: row.email_verified_at?.toISOString?.() ?? row.emailVerifiedAt ?? null,
    verificationTokenHash: row.verification_token_hash ?? row.verificationTokenHash ?? null,
    verificationExpiresAt: row.verification_expires_at?.toISOString?.() ?? row.verificationExpiresAt ?? null,
    passwordResetTokenHash: row.password_reset_token_hash ?? row.passwordResetTokenHash ?? null,
    passwordResetExpiresAt: row.password_reset_expires_at?.toISOString?.() ?? row.passwordResetExpiresAt ?? null,
    createdAt: row.created_at?.toISOString?.() ?? row.createdAt ?? null,
  };
}

export async function createCustomerAccount({ id, email, fullName, passwordHash, verificationTokenHash, verificationExpiresAt }) {
  if (!pool) {
    return updateStore((store) => {
      if (store.users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
        const error = new Error("Customer account already exists.");
        error.code = "23505";
        throw error;
      }
      const user = { id, email, fullName, passwordHash, emailVerifiedAt: null, verificationTokenHash, verificationExpiresAt, createdAt: new Date().toISOString() };
      store.users.push(user);
      return user;
    });
  }
  const result = await pool.query(`
    INSERT INTO customer_accounts (id, email, full_name, password_hash, verification_token_hash, verification_expires_at)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, email, full_name, password_hash, email_verified_at, verification_token_hash, verification_expires_at, created_at
  `, [id, email, fullName, passwordHash, verificationTokenHash, verificationExpiresAt]);
  return mapCustomerRow(result.rows[0]);
}

export async function getCustomerAccountByEmail(email) {
  if (!pool) return mapCustomerRow((await getStore()).users.find((user) => user.email.toLowerCase() === email.toLowerCase()));
  const result = await pool.query("SELECT * FROM customer_accounts WHERE lower(email) = lower($1) LIMIT 1", [email]);
  return mapCustomerRow(result.rows[0]);
}

export async function getCustomerAccountById(id) {
  if (!pool) return mapCustomerRow((await getStore()).users.find((user) => user.id === id));
  const result = await pool.query("SELECT * FROM customer_accounts WHERE id = $1 LIMIT 1", [id]);
  return mapCustomerRow(result.rows[0]);
}

export async function setCustomerPasswordReset(email, tokenHash, expiresAt) {
  if (!pool) {
    return updateStore((store) => {
      const user = store.users.find((item) => item.email.toLowerCase() === email.toLowerCase() && item.emailVerifiedAt);
      if (!user) return null;
      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = expiresAt;
      return user;
    });
  }
  const result = await pool.query(`
    UPDATE customer_accounts SET password_reset_token_hash = $2, password_reset_expires_at = $3
    WHERE lower(email) = lower($1) AND email_verified_at IS NOT NULL
    RETURNING *
  `, [email, tokenHash, expiresAt]);
  return mapCustomerRow(result.rows[0]);
}

export async function resetCustomerPassword(tokenHash, passwordHash) {
  if (!pool) {
    return updateStore((store) => {
      const user = store.users.find((item) => item.passwordResetTokenHash === tokenHash && item.passwordResetExpiresAt && new Date(item.passwordResetExpiresAt) > new Date());
      if (!user) return null;
      user.passwordHash = passwordHash;
      user.passwordResetTokenHash = null;
      user.passwordResetExpiresAt = null;
      return user;
    });
  }
  const result = await pool.query(`
    UPDATE customer_accounts SET password_hash = $2, password_reset_token_hash = NULL, password_reset_expires_at = NULL
    WHERE password_reset_token_hash = $1 AND password_reset_expires_at > now()
    RETURNING *
  `, [tokenHash, passwordHash]);
  return mapCustomerRow(result.rows[0]);
}

export async function replaceCustomerVerification(email, verificationTokenHash, verificationExpiresAt) {
  if (!pool) {
    return updateStore((store) => {
      const user = store.users.find((item) => item.email.toLowerCase() === email.toLowerCase() && !item.emailVerifiedAt);
      if (!user) return null;
      user.verificationTokenHash = verificationTokenHash;
      user.verificationExpiresAt = verificationExpiresAt;
      return user;
    });
  }
  const result = await pool.query(`
    UPDATE customer_accounts SET verification_token_hash = $2, verification_expires_at = $3
    WHERE lower(email) = lower($1) AND email_verified_at IS NULL
    RETURNING *
  `, [email, verificationTokenHash, verificationExpiresAt]);
  return mapCustomerRow(result.rows[0]);
}

export async function verifyCustomerAccountEmail(tokenHash) {
  if (!pool) {
    return updateStore((store) => {
      const user = store.users.find((item) => item.verificationTokenHash === tokenHash && item.verificationExpiresAt && new Date(item.verificationExpiresAt) > new Date());
      if (!user) return null;
      user.emailVerifiedAt = new Date().toISOString();
      user.verificationTokenHash = null;
      user.verificationExpiresAt = null;
      return user;
    });
  }
  const result = await pool.query(`
    UPDATE customer_accounts
    SET email_verified_at = now(), verification_token_hash = NULL, verification_expires_at = NULL
    WHERE verification_token_hash = $1 AND verification_expires_at > now() AND email_verified_at IS NULL
    RETURNING *
  `, [tokenHash]);
  return mapCustomerRow(result.rows[0]);
}

export async function linkVerifiedGuestOrders(userId, email) {
  if (!pool) {
    return updateStore((store) => {
      let linked = 0;
      for (const order of store.orders) {
        if (order.payment?.status === "paid" && order.value.email?.toLowerCase() === email.toLowerCase() && order.ownerId !== userId) {
          order.ownerId = userId;
          linked += 1;
        }
      }
      return linked;
    });
  }
  const result = await pool.query(`
    UPDATE marketplace_orders SET owner_id = $1
    WHERE lower(value->>'email') = lower($2) AND payment->>'status' = 'paid' AND owner_id <> $1
    RETURNING id
  `, [userId, email]);
  return result.rowCount ?? 0;
}

export async function moveGuestSelectionsToAccount(guestOwnerId, userId) {
  if (guestOwnerId === userId) return 0;
  if (!pool) {
    return updateStore((store) => {
      const guests = store.selections.filter((item) => item.ownerId === guestOwnerId);
      const accountDomains = new Set(store.selections.filter((item) => item.ownerId === userId).map((item) => item.value.domain.toLowerCase()));
      let moved = 0;
      for (const item of guests) {
        if (accountDomains.has(item.value.domain.toLowerCase())) {
          store.selections = store.selections.filter((current) => current.id !== item.id);
        } else {
          item.ownerId = userId;
          accountDomains.add(item.value.domain.toLowerCase());
          moved += 1;
        }
      }
      return moved;
    });
  }
  return transaction(async (client) => {
    const guests = await client.query("SELECT id, value FROM marketplace_selections WHERE owner_id = $1 FOR UPDATE", [guestOwnerId]);
    let moved = 0;
    for (const selection of guests.rows) {
      const exists = await client.query("SELECT id FROM marketplace_selections WHERE owner_id = $1 AND lower(value->>'domain') = lower($2) LIMIT 1", [userId, selection.value.domain]);
      if (exists.rowCount) {
        await client.query("DELETE FROM marketplace_selections WHERE id = $1", [selection.id]);
      } else {
        await client.query("UPDATE marketplace_selections SET owner_id = $1 WHERE id = $2", [userId, selection.id]);
        moved += 1;
      }
    }
    return moved;
  });
}

export async function listCustomerOrders(userId) {
  if (!pool) {
    return (await getStore()).orders
      .filter((order) => order.ownerId === userId && order.payment?.status === "paid")
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
  }
  const result = await pool.query(`
    SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
    FROM marketplace_orders WHERE owner_id = $1 AND payment->>'status' = 'paid'
    ORDER BY created_at DESC
  `, [userId]);
  return result.rows.map(mapOrderRow);
}

export async function listOwnerSelections(ownerId) {
  if (!pool) return (await getStore()).selections.filter((record) => record.ownerId === ownerId);
  const result = await pool.query(
    "SELECT id, owner_id, value FROM marketplace_selections WHERE owner_id = $1 ORDER BY created_at",
    [ownerId],
  );
  return result.rows.map(mapSelectionRow);
}

export async function createOwnerSelection(ownerId, value) {
  if (!pool) {
    return updateStore((store) => {
      const existing = store.selections.find((record) => record.ownerId === ownerId && record.value.domain.toLowerCase() === value.domain.toLowerCase());
      if (existing) return existing;
      const created = { id: randomUUID(), ownerId, value };
      store.selections.push(created);
      return created;
    });
  }
  const created = await pool.query(`
    INSERT INTO marketplace_selections (id, owner_id, value)
    VALUES ($1, $2, $3::jsonb)
    ON CONFLICT DO NOTHING
    RETURNING id, owner_id, value
  `, [randomUUID(), ownerId, JSON.stringify(value)]);
  if (created.rows[0]) return mapSelectionRow(created.rows[0]);
  const existing = await pool.query(
    "SELECT id, owner_id, value FROM marketplace_selections WHERE owner_id = $1 AND lower(value->>'domain') = lower($2)",
    [ownerId, value.domain],
  );
  if (!existing.rows[0]) throw new Error("The site selection could not be saved.");
  return mapSelectionRow(existing.rows[0]);
}

export async function deleteOwnerSelection(ownerId, id) {
  if (!pool) {
    return updateStore((store) => {
      const index = store.selections.findIndex((record) => record.id === id && record.ownerId === ownerId);
      if (index < 0) return false;
      store.selections.splice(index, 1);
      return true;
    });
  }
  const result = await pool.query("DELETE FROM marketplace_selections WHERE id = $1 AND owner_id = $2", [id, ownerId]);
  return result.rowCount > 0;
}

export async function createPendingOrder({ ownerId, idempotencyKey, value, domains }) {
  if (!pool) {
    return updateStore((store) => {
      const existing = store.orders.find((record) => record.ownerId === ownerId && record.idempotencyKey === idempotencyKey);
      if (existing) return existing;
      const selectedDomains = new Set(store.selections.filter((record) => record.ownerId === ownerId).map((record) => record.value.domain.toLowerCase()));
      if (domains.some((domain) => !selectedDomains.has(domain))) return null;
      const created = {
        id: randomUUID(), ownerId, idempotencyKey, value,
        payment: { provider: value.payment, status: "pending", reference: null },
        createdAt: new Date().toISOString(),
      };
      store.orders.push(created);
      return created;
    });
  }
  return transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(58492, 1)");
    const previous = await client.query(`
      SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
      FROM marketplace_orders WHERE owner_id = $1 AND idempotency_key = $2
      FOR UPDATE
    `, [ownerId, idempotencyKey]);
    if (previous.rows[0]) return mapOrderRow(previous.rows[0]);
    const selected = await client.query(`
      SELECT count(*)::int AS count FROM marketplace_selections
      WHERE owner_id = $1 AND lower(value->>'domain') = ANY($2::text[])
    `, [ownerId, domains]);
    if (selected.rows[0].count !== domains.length) return null;
    const id = randomUUID();
    const payment = { provider: value.payment, status: "pending", reference: null };
    const inserted = await client.query(`
      INSERT INTO marketplace_orders (id, owner_id, idempotency_key, value, payment)
      VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
      ON CONFLICT (owner_id, idempotency_key) DO NOTHING
      RETURNING id, owner_id, idempotency_key, value, payment, created_at
    `, [id, ownerId, idempotencyKey, JSON.stringify(value), JSON.stringify(payment)]);
    if (inserted.rows[0]) return mapOrderRow(inserted.rows[0]);
    const existing = await client.query(`
      SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
      FROM marketplace_orders WHERE owner_id = $1 AND idempotency_key = $2
    `, [ownerId, idempotencyKey]);
    return existing.rows[0] ? mapOrderRow(existing.rows[0]) : null;
  });
}

export async function updateOrderPaymentReference(orderId, reference) {
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.id === orderId);
      if (!record) return false;
      record.payment.reference = reference;
      return true;
    });
  }
  const result = await pool.query(
    "UPDATE marketplace_orders SET payment = jsonb_set(payment, '{reference}', to_jsonb($2::text), true) WHERE id = $1",
    [orderId, reference],
  );
  return result.rowCount > 0;
}

export async function markOrderPaymentFailed(orderId) {
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.id === orderId);
      if (!record || record.payment?.status !== "pending") return false;
      record.payment.status = "failed";
      return true;
    });
  }
  const result = await pool.query(`
    UPDATE marketplace_orders
    SET payment = jsonb_set(payment, '{status}', '"failed"'::jsonb, true)
    WHERE id = $1 AND payment->>'status' = 'pending'
  `, [orderId]);
  return result.rowCount > 0;
}

export async function getOwnerOrderByPayment(ownerId, provider, reference) {
  if (!pool) {
    return (await getStore()).orders.find((record) => record.ownerId === ownerId && record.payment?.provider === provider && record.payment.reference === reference) ?? null;
  }
  const result = await pool.query(`
    SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
    FROM marketplace_orders
    WHERE owner_id = $1 AND payment->>'provider' = $2 AND payment->>'reference' = $3
    LIMIT 1
  `, [ownerId, provider, reference]);
  return result.rows[0] ? mapOrderRow(result.rows[0]) : null;
}

export async function getOwnerOrderByOrderId(ownerId, orderId) {
  if (!pool) {
    return (await getStore()).orders.find((record) => record.ownerId === ownerId && record.value.orderId === orderId) ?? null;
  }
  const result = await pool.query(`
    SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
    FROM marketplace_orders WHERE owner_id = $1 AND value->>'orderId' = $2 LIMIT 1
  `, [ownerId, orderId]);
  return result.rows[0] ? mapOrderRow(result.rows[0]) : null;
}

export async function updateOwnerOrderRequirements(ownerId, orderId, value) {
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.ownerId === ownerId && item.value.orderId === orderId && item.payment?.status === "paid");
      if (!record) return null;
      record.value = value;
      return record;
    });
  }
  const result = await pool.query(`
    UPDATE marketplace_orders SET value = $3::jsonb
    WHERE owner_id = $1 AND value->>'orderId' = $2 AND payment->>'status' = 'paid'
    RETURNING id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
  `, [ownerId, orderId, JSON.stringify(value)]);
  return result.rows[0] ? mapOrderRow(result.rows[0]) : null;
}

export async function markOwnerOrderEmailSent(ownerId, orderId, kind) {
  const field = kind === "customer" ? "customerOrderEmailSentAt" : kind === "admin" ? "adminOrderNotificationSentAt" : "";
  if (!field) throw new Error("Invalid order email type.");
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.ownerId === ownerId && item.value.orderId === orderId && item.payment?.status === "paid");
      if (!record) return null;
      record.value[field] ??= new Date().toISOString();
      return record.value[field];
    });
  }
  const updated = await pool.query(`
    UPDATE marketplace_orders
    SET value = jsonb_set(value, ARRAY[$3]::text[], to_jsonb($4::text), true)
    WHERE owner_id = $1 AND value->>'orderId' = $2 AND payment->>'status' = 'paid' AND NOT (value ? $3)
    RETURNING value->>$3 AS sent_at
  `, [ownerId, orderId, field, new Date().toISOString()]);
  if (updated.rows[0]) return updated.rows[0].sent_at;
  const existing = await pool.query("SELECT value->>$3 AS sent_at FROM marketplace_orders WHERE owner_id = $1 AND value->>'orderId' = $2 AND payment->>'status' = 'paid'", [ownerId, orderId, field]);
  return existing.rows[0]?.sent_at ?? null;
}

export async function markOrderPaid(provider, reference, orderId, paidMinorAmount, paidCurrency, expectedMinorAmount, expectedCurrency) {
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.payment?.provider === provider && item.payment.reference === reference && item.value.orderId === orderId);
      if (!record || paidMinorAmount !== expectedMinorAmount(record.value.total) || paidCurrency !== expectedCurrency.toLowerCase()) return null;
      record.payment.status = "paid";
      record.payment.paidAt ??= new Date().toISOString();
      const domains = new Set(record.value.sites.map((site) => site.domain.toLowerCase()));
      store.selections = store.selections.filter((selection) => selection.ownerId !== record.ownerId || !domains.has(selection.value.domain.toLowerCase()));
      return record;
    });
  }
  return transaction(async (client) => {
    const result = await client.query(`
      SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
      FROM marketplace_orders
      WHERE payment->>'provider' = $1 AND payment->>'reference' = $2 AND value->>'orderId' = $3
      FOR UPDATE
    `, [provider, reference, orderId]);
    if (!result.rows[0]) return null;
    const record = mapOrderRow(result.rows[0]);
    if (paidMinorAmount !== expectedMinorAmount(record.value.total) || paidCurrency !== expectedCurrency.toLowerCase()) return null;
    record.payment.status = "paid";
    record.payment.paidAt ??= new Date().toISOString();
    await client.query("UPDATE marketplace_orders SET payment = $2::jsonb WHERE id = $1", [record.id, JSON.stringify(record.payment)]);
    const domains = record.value.sites.map((site) => site.domain.toLowerCase());
    await client.query(
      "DELETE FROM marketplace_selections WHERE owner_id = $1 AND lower(value->>'domain') = ANY($2::text[])",
      [record.ownerId, domains],
    );
    return record;
  });
}

export async function listAdminOrders(status = null) {
  if (!pool) {
    return (await getStore()).orders
      .filter((record) => record.payment?.status === "paid" && (!status || (record.fulfillmentStatus ?? "pending") === status))
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .slice(0, 300);
  }
  const result = await pool.query(`
    SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
    FROM marketplace_orders
    WHERE payment->>'status' = 'paid' AND ($1::text IS NULL OR fulfillment_status = $1)
    ORDER BY created_at DESC
    LIMIT 300
  `, [status]);
  return result.rows.map(mapOrderRow);
}

export async function createContactInquiry({ name, subject, email, message }) {
  const inquiry = { id: randomUUID(), name, subject, email, message, notificationEmailSentAt: null, notificationEmailError: "", createdAt: new Date().toISOString() };
  if (!pool) {
    return updateStore((store) => {
      store.inquiries ??= [];
      store.inquiries.push(inquiry);
      return inquiry;
    });
  }
  const result = await pool.query(`
    INSERT INTO contact_inquiries (id, name, subject, email, message)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, name, subject, email, message, notification_email_sent_at, notification_email_error, created_at
  `, [inquiry.id, name, subject, email, message]);
  const row = result.rows[0];
  return { id: row.id, name: row.name, subject: row.subject, email: row.email, message: row.message, notificationEmailSentAt: row.notification_email_sent_at?.toISOString() ?? null, notificationEmailError: row.notification_email_error ?? "", createdAt: row.created_at.toISOString() };
}

export async function updateContactInquiryNotification(id, { sentAt = null, error = "" }) {
  if (!pool) {
    return updateStore((store) => {
      const inquiry = (store.inquiries ?? []).find((item) => item.id === id);
      if (!inquiry) return false;
      inquiry.notificationEmailSentAt = sentAt;
      inquiry.notificationEmailError = error;
      return true;
    });
  }
  const result = await pool.query(`
    UPDATE contact_inquiries SET notification_email_sent_at = $2, notification_email_error = $3 WHERE id = $1
  `, [id, sentAt, error]);
  return result.rowCount > 0;
}

export async function listContactInquiries(limit = 200) {
  if (!pool) {
    return (await getStore()).inquiries
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .slice(0, limit);
  }
  const result = await pool.query(`
    SELECT id, name, subject, email, message, notification_email_sent_at, notification_email_error, created_at
    FROM contact_inquiries ORDER BY created_at DESC LIMIT $1
  `, [limit]);
  return result.rows.map((row) => ({ id: row.id, name: row.name, subject: row.subject, email: row.email, message: row.message, notificationEmailSentAt: row.notification_email_sent_at?.toISOString() ?? null, notificationEmailError: row.notification_email_error ?? "", createdAt: row.created_at.toISOString() }));
}

export async function getAdminDashboardAnalytics(period = "month") {
  const unit = ["day", "month", "year"].includes(period) ? period : "month";
  if (!pool) {
    const store = await getStore();
    const users = store.users ?? [];
    const orders = store.orders ?? [];
    const grouped = new Map();
    const bucketFor = (value) => {
      const date = new Date(value);
      if (!Number.isFinite(date.getTime())) return null;
      if (unit === "year") return `${date.getUTCFullYear()}`;
      if (unit === "month") return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
    };
    const getBucket = (key) => {
      if (!grouped.has(key)) grouped.set(key, { bucket: key, signups: 0, verifiedSignups: 0, orders: 0, paidOrders: 0, revenue: 0, pendingOrders: 0, inProgressOrders: 0, completedOrders: 0, cancelledOrders: 0 });
      return grouped.get(key);
    };
    for (const user of users) {
      const key = bucketFor(user.createdAt);
      if (!key) continue;
      const item = getBucket(key);
      item.signups += 1;
      if (user.emailVerifiedAt) item.verifiedSignups += 1;
    }
    for (const order of orders) {
      const key = bucketFor(order.createdAt);
      if (!key) continue;
      const item = getBucket(key);
      const status = order.fulfillmentStatus ?? "pending";
      item.orders += 1;
      if (order.payment?.status === "paid") {
        item.paidOrders += 1;
        item.revenue += Number(order.value?.total) || 0;
      }
      if (status === "pending") item.pendingOrders += 1;
      if (status === "in_progress") item.inProgressOrders += 1;
      if (status === "completed") item.completedOrders += 1;
      if (status === "cancelled") item.cancelledOrders += 1;
    }
    return {
      summary: {
        usersTotal: users.length,
        verifiedUsers: users.filter((user) => user.emailVerifiedAt).length,
        pendingVerifications: users.filter((user) => !user.emailVerifiedAt).length,
        ordersTotal: orders.length,
        paidOrders: orders.filter((order) => order.payment?.status === "paid").length,
        totalRevenue: orders.reduce((sum, order) => sum + (order.payment?.status === "paid" ? Number(order.value?.total) || 0 : 0), 0),
        pendingOrders: orders.filter((order) => (order.fulfillmentStatus ?? "pending") === "pending").length,
        inProgressOrders: orders.filter((order) => order.fulfillmentStatus === "in_progress").length,
        completedOrders: orders.filter((order) => order.fulfillmentStatus === "completed").length,
        cancelledOrders: orders.filter((order) => order.fulfillmentStatus === "cancelled").length,
      },
      periods: [...grouped.values()].sort((a, b) => b.bucket.localeCompare(a.bucket)),
    };
  }

  const [users, orderSummary, userPeriods, orderPeriods] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE email_verified_at IS NOT NULL)::int AS verified FROM customer_accounts`),
    pool.query(`
      SELECT count(*)::int AS total,
        count(*) FILTER (WHERE payment->>'status' = 'paid')::int AS paid,
        COALESCE(sum((value->>'total')::numeric) FILTER (WHERE payment->>'status' = 'paid'), 0)::numeric AS revenue,
        count(*) FILTER (WHERE fulfillment_status = 'pending')::int AS pending,
        count(*) FILTER (WHERE fulfillment_status = 'in_progress')::int AS in_progress,
        count(*) FILTER (WHERE fulfillment_status = 'completed')::int AS completed,
        count(*) FILTER (WHERE fulfillment_status = 'cancelled')::int AS cancelled
      FROM marketplace_orders
    `),
    pool.query(`SELECT date_trunc('${unit}', created_at) AS bucket, count(*)::int AS signups, count(*) FILTER (WHERE email_verified_at IS NOT NULL)::int AS verified_signups FROM customer_accounts GROUP BY 1`),
    pool.query(`
      SELECT date_trunc('${unit}', created_at) AS bucket, count(*)::int AS orders,
        count(*) FILTER (WHERE payment->>'status' = 'paid')::int AS paid_orders,
        COALESCE(sum((value->>'total')::numeric) FILTER (WHERE payment->>'status' = 'paid'), 0)::numeric AS revenue,
        count(*) FILTER (WHERE fulfillment_status = 'pending')::int AS pending,
        count(*) FILTER (WHERE fulfillment_status = 'in_progress')::int AS in_progress,
        count(*) FILTER (WHERE fulfillment_status = 'completed')::int AS completed,
        count(*) FILTER (WHERE fulfillment_status = 'cancelled')::int AS cancelled
      FROM marketplace_orders GROUP BY 1
    `),
  ]);
  const periods = new Map();
  const bucketText = (date) => {
    const iso = date.toISOString();
    return unit === "year" ? iso.slice(0, 4) : unit === "month" ? iso.slice(0, 7) : iso.slice(0, 10);
  };
  for (const row of userPeriods.rows) periods.set(bucketText(row.bucket), { bucket: bucketText(row.bucket), signups: row.signups, verifiedSignups: row.verified_signups, orders: 0, paidOrders: 0, revenue: 0, pendingOrders: 0, inProgressOrders: 0, completedOrders: 0, cancelledOrders: 0 });
  for (const row of orderPeriods.rows) {
    const bucket = bucketText(row.bucket);
    const item = periods.get(bucket) ?? { bucket, signups: 0, verifiedSignups: 0, orders: 0, paidOrders: 0, revenue: 0, pendingOrders: 0, inProgressOrders: 0, completedOrders: 0, cancelledOrders: 0 };
    Object.assign(item, { orders: row.orders, paidOrders: row.paid_orders, revenue: Number(row.revenue), pendingOrders: row.pending, inProgressOrders: row.in_progress, completedOrders: row.completed, cancelledOrders: row.cancelled });
    periods.set(bucket, item);
  }
  const userSummary = users.rows[0];
  const orders = orderSummary.rows[0];
  return {
    summary: {
      usersTotal: userSummary.total,
      verifiedUsers: userSummary.verified,
      pendingVerifications: userSummary.total - userSummary.verified,
      ordersTotal: orders.total,
      paidOrders: orders.paid,
      totalRevenue: Number(orders.revenue),
      pendingOrders: orders.pending,
      inProgressOrders: orders.in_progress,
      completedOrders: orders.completed,
      cancelledOrders: orders.cancelled,
    },
    periods: [...periods.values()].sort((a, b) => b.bucket.localeCompare(a.bucket)),
  };
}

export async function getAdminOrderById(id) {
  if (!pool) return (await getStore()).orders.find((record) => record.id === id && record.payment?.status === "paid") ?? null;
  const result = await pool.query(`
    SELECT id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
    FROM marketplace_orders WHERE id = $1 AND payment->>'status' = 'paid'
  `, [id]);
  return result.rows[0] ? mapOrderRow(result.rows[0]) : null;
}

export async function updateAdminOrderStatus(id, status, message, completionLinks = []) {
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.id === id && item.payment?.status === "paid");
      if (!record) return null;
      record.fulfillmentStatus = status;
      record.completionMessage = message;
      record.completionLinks = completionLinks;
      record.completedAt = status === "completed" ? (record.completedAt ?? new Date().toISOString()) : null;
      return record;
    });
  }
  const result = await pool.query(`
    UPDATE marketplace_orders
    SET fulfillment_status = $2,
        completion_message = $3,
        completion_links = $4::jsonb,
        completed_at = CASE WHEN $2 = 'completed' THEN COALESCE(completed_at, now()) ELSE NULL END
    WHERE id = $1 AND payment->>'status' = 'paid'
    RETURNING id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
  `, [id, status, message, JSON.stringify(completionLinks)]);
  return result.rows[0] ? mapOrderRow(result.rows[0]) : null;
}

export async function recordOrderCompletionEmail(id, message, completionLinks = []) {
  if (!pool) {
    return updateStore((store) => {
      const record = store.orders.find((item) => item.id === id && item.payment?.status === "paid" && item.fulfillmentStatus === "completed");
      if (!record) return null;
      record.completionMessage = message;
      record.completionLinks = completionLinks;
      record.completionEmailSentAt = new Date().toISOString();
      return record;
    });
  }
  const result = await pool.query(`
    UPDATE marketplace_orders
    SET completion_message = $2, completion_links = $3::jsonb, completion_email_sent_at = now()
    WHERE id = $1 AND payment->>'status' = 'paid' AND fulfillment_status = 'completed'
    RETURNING id, owner_id, idempotency_key, value, payment, fulfillment_status, completion_message, completed_at, completion_email_sent_at, completion_links, created_at
  `, [id, message, JSON.stringify(completionLinks)]);
  return result.rows[0] ? mapOrderRow(result.rows[0]) : null;
}

export async function closeStore() {
  if (!pool) return;
  const currentPool = pool;
  pool = undefined;
  await currentPool.end();
}
