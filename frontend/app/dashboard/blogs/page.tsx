"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, BadgeCheck, BookOpenText, Check, CircleAlert, Eye, FileImage, FilePlus2, Loader2, LogOut, Plus, Save, Send, Trash2, Upload } from "lucide-react";
import BrandWordmark from "../../_components/BrandWordmark";
import BlogContent from "../../_components/BlogContent";
import { adminBlogLogin, adminDeleteBlog, adminListBlogs, adminSaveBlog, adminUploadBlogImage, type BlogPost, type BlogPostInput } from "@/lib/api";

type EditorForm = Omit<BlogPostInput, "tags"> & { tags: string };

const blankPost = (): EditorForm => ({ title: "", slug: "", excerpt: "", content: "", category: "SEO Guides", tags: "", focusKeyword: "", author: "Guest Postings", coverImage: "", coverAlt: "", coverTitle: "", coverCaption: "", metaTitle: "", metaDescription: "", status: "draft" });
const inputClass = "w-full rounded-xl border border-[#E7E8D9] bg-white px-3.5 py-2.5 text-sm text-[#26351F] outline-none placeholder:text-[#9AA18F] focus:border-[#4F7D32] focus:ring-2 focus:ring-[#EDF6E7]";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6D775F]";

function slugify(value: string) { return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120).replace(/-$/, ""); }
function wordCount(content: string) { return content.trim() ? content.trim().split(/\s+/).length : 0; }
function toEditor(post: BlogPost): EditorForm { return { title: post.title, slug: post.slug, excerpt: post.excerpt, content: post.content, category: post.category, tags: (post.tags ?? []).join(", "), focusKeyword: post.focusKeyword ?? "", author: post.author, coverImage: post.coverImage, coverAlt: post.coverAlt, coverTitle: post.coverTitle ?? "", coverCaption: post.coverCaption ?? "", metaTitle: post.metaTitle, metaDescription: post.metaDescription, status: post.status }; }
function toInput(form: EditorForm, status = form.status): BlogPostInput { return { ...form, tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean), status }; }

export default function AdminBlogsPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [postId, setPostId] = useState("");
  const [form, setForm] = useState<EditorForm>(blankPost);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem("guestpost-pro.blog-admin-token") ?? "";
    setToken(saved);
    if (!saved) setLoading(false);
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    adminListBlogs(token).then(({ posts: list }) => { if (!cancelled) setPosts(list); }).catch((reason: unknown) => {
      if (cancelled) return;
      setError(reason instanceof Error ? reason.message : "Blog posts could not be loaded.");
      if (reason instanceof Error && reason.message.includes("sign-in")) { sessionStorage.removeItem("guestpost-pro.blog-admin-token"); setToken(""); }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  const words = wordCount(form.content);
  const seoChecks = useMemo(() => {
    const title = form.metaTitle || form.title;
    const description = form.metaDescription || form.excerpt;
    const keyword = form.focusKeyword.trim().toLowerCase();
    const bodyText = form.content.replace(/[#>*_`\[\]()!-]/g, " ").toLowerCase();
    const firstSection = bodyText.slice(0, 650);
    return [
      { label: "SEO title is 30–60 characters", ok: title.length >= 30 && title.length <= 60, detail: `${title.length}/60` },
      { label: "Meta description is 120–160 characters", ok: description.length >= 120 && description.length <= 160, detail: `${description.length}/160` },
      { label: "Focus keyword appears in the SEO title", ok: Boolean(keyword && title.toLowerCase().includes(keyword)), detail: keyword || "Set a focus keyword" },
      { label: "Focus keyword appears in the description", ok: Boolean(keyword && description.toLowerCase().includes(keyword)), detail: "Use the phrase naturally" },
      { label: "Focus keyword appears near the start", ok: Boolean(keyword && firstSection.includes(keyword)), detail: "Include it in the introduction" },
      { label: "Article has at least 600 words", ok: words >= 600, detail: `${words} words` },
      { label: "Article uses section headings", ok: /^##\s+/m.test(form.content), detail: "Add ## headings" },
      { label: "Cover image has descriptive alt text", ok: Boolean(form.coverImage && form.coverAlt.trim()), detail: form.coverImage && form.coverAlt.trim() ? "Image metadata set" : "Add image and alt text" },
      { label: "Readable URL slug", ok: Boolean(form.slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)), detail: "lowercase-with-hyphens" },
      { label: "Focus keyword appears in the URL", ok: Boolean(keyword && form.slug.includes(slugify(keyword))), detail: form.slug || "Write the article title first" },
    ];
  }, [form, words]);
  const score = Math.round((seoChecks.filter((item) => item.ok).length / seoChecks.length) * 100);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoginBusy(true); setError("");
    try { const result = await adminBlogLogin(password); sessionStorage.setItem("guestpost-pro.blog-admin-token", result.token); setToken(result.token); setPassword(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Admin sign-in failed."); }
    finally { setLoginBusy(false); }
  }

  function startNew() { setPostId(""); setForm(blankPost()); setError(""); setNotice(""); setShowPreview(false); }
  function editPost(post: BlogPost) { setPostId(post.id); setForm(toEditor(post)); setError(""); setNotice(""); setShowPreview(false); }
  function changeTitle(title: string) { setForm((current) => ({ ...current, title, slug: postId ? current.slug : slugify(title) })); }

  async function uploadImage(file: File, target: "cover" | "article") {
    setError(""); setNotice("");
    if (file.size > 5 * 1024 * 1024) { setError("Images must be 5 MB or smaller."); return; }
    if (target === "article" && !imageAlt.trim()) { setError("Add an image description before uploading an article image."); return; }
    setUploading(true);
    try {
      const { image } = await adminUploadBlogImage(token, file);
      if (target === "cover") {
        setForm((current) => ({ ...current, coverImage: image.url }));
        setNotice("Featured image uploaded. Add its alt text before publishing.");
      } else {
        const markdownImage = `![${imageAlt.trim()}](${image.url})`;
        setForm((current) => ({ ...current, content: `${current.content}${current.content.trim() ? "\n\n" : ""}${markdownImage}\n\n` }));
        setImageAlt("");
        setNotice("Article image uploaded and added to the article.");
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Image upload failed."); }
    finally { setUploading(false); }
  }

  async function savePost(status: "draft" | "published") {
    if (!token) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const { post } = await adminSaveBlog(token, toInput(form, status), postId || undefined);
      setPosts((current) => [post, ...current.filter((item) => item.id !== post.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setPostId(post.id); setForm(toEditor(post)); setNotice(status === "published" ? "Article published and available on /blogs." : "Draft saved.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Article could not be saved."); }
    finally { setSaving(false); }
  }

  async function deletePost() {
    if (!token || !postId || !window.confirm("Delete this blog post permanently?")) return;
    setSaving(true); setError("");
    try { await adminDeleteBlog(token, postId); setPosts((current) => current.filter((post) => post.id !== postId)); startNew(); setNotice("Blog post deleted."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Blog post could not be deleted."); }
    finally { setSaving(false); }
  }

  function insertImage() {
    if (!imageUrl.trim()) { setError("Add an image URL first."); return; }
    try { const url = new URL(imageUrl); if (!['https:', 'http:'].includes(url.protocol)) throw new Error(); }
    catch { setError("Use a valid https or http image URL."); return; }
    setForm((current) => ({ ...current, content: `${current.content}${current.content.trim() ? "\n\n" : ""}![${imageAlt.trim() || "Article image"}](${imageUrl.trim()})\n\n` }));
    setImageUrl(""); setImageAlt(""); setError(""); setNotice("Image markdown added to the article.");
  }

  function signOut() { sessionStorage.removeItem("guestpost-pro.blog-admin-token"); setToken(""); setPosts([]); }

  if (!token) return <main className="grid min-h-screen place-items-center bg-[#F7F8F3] px-4 py-10 text-[#26351F]"><section className="w-full max-w-md rounded-3xl border border-[#E7E8D9] bg-white p-7 shadow-[0_12px_40px_rgba(38,53,31,.06)]"><Link href="/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#59624D]"><ArrowLeft size={15} /> Admin dashboard</Link><BrandWordmark /><h1 className="mt-5 text-2xl font-semibold">Blog studio</h1><p className="mt-2 text-sm leading-6 text-[#59624D]">Sign in with your separate blog studio password to write, optimize and publish articles.</p><form onSubmit={signIn} className="mt-6 space-y-4"><label className="block"><span className={labelClass}>Blog studio password</span><input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} /></label>{error && <p role="alert" className="rounded-xl bg-[#FCEBE7] p-3 text-sm text-[#9E2717]">{error}</p>}<button disabled={loginBusy} className="blog-primary-button inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white">{loginBusy ? <Loader2 size={16} className="animate-spin" /> : "Sign in to blog studio"}</button></form></section></main>;

  return <main className="min-h-screen bg-[#F7F8F3] text-[#26351F]">
    <header className="sticky top-0 z-20 border-b border-[#E7E8D9] bg-white/95 backdrop-blur"><div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 py-3 sm:px-6"><div className="flex min-w-0 items-center gap-3"><Link href="/dashboard" aria-label="Admin dashboard" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E7E8D9] text-[#59624D] hover:border-[#4F7D32]"><ArrowLeft size={17} /></Link><div className="min-w-0"><BrandWordmark className="text-[11px]" /><p className="truncate text-sm font-semibold">Blog studio</p></div></div><div className="flex items-center gap-2"><Link href="/blogs" target="_blank" className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-3 text-sm font-medium hover:border-[#4F7D32]"><Eye size={15} /><span className="hidden sm:inline">View blog</span><ArrowUpRight size={14} /></Link><button onClick={signOut} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-3 text-sm font-medium hover:border-[#4F7D32]"><LogOut size={15} /><span className="hidden sm:inline">Sign out</span></button></div></div></header>
    <div className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 sm:py-8"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.14em] text-[#4F7D32]">Content &amp; organic search</p><h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Blog publishing studio</h1><p className="mt-2 text-sm text-[#59624D]">Write articles, preview SEO metadata and publish to your public blog.</p></div><button onClick={startNew} className="blog-primary-button inline-flex min-h-11 items-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3D6428]"><Plus size={17} /> New article</button></div>
      {(error || notice) && <p role={error ? "alert" : "status"} className={`mb-5 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${error ? "border-[#F4C2B7] bg-[#FCEBE7] text-[#9E2717]" : "border-[#CDE4BE] bg-[#EDF6E7] text-[#315B20]"}`}>{error ? <CircleAlert size={17} className="mt-0.5 shrink-0" /> : <Check size={17} className="mt-0.5 shrink-0" />}{error || notice}</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-2xl border border-[#E7E8D9] bg-white"><div className="flex items-center justify-between border-b border-[#EEF0E8] px-4 py-3.5"><div><h2 className="text-sm font-semibold">Articles</h2><p className="text-xs text-[#6D775F]">{posts.length} saved</p></div><BookOpenText size={18} className="text-[#4F7D32]" /></div>{loading ? <p className="flex items-center justify-center gap-2 p-7 text-sm text-[#6D775F]"><Loader2 size={16} className="animate-spin" />Loading…</p> : posts.length ? <ul className="max-h-[420px] divide-y divide-[#EEF0E8] overflow-auto xl:max-h-[720px]">{posts.map((post) => <li key={post.id}><button onClick={() => editPost(post)} className={`w-full px-4 py-3 text-left transition hover:bg-[#F7F8F3] ${post.id === postId ? "bg-[#F4F8F0]" : ""}`}><span className="flex items-start justify-between gap-2"><span className="line-clamp-2 text-sm font-semibold">{post.title || "Untitled article"}</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${post.status === "published" ? "bg-[#EDF6E7] text-[#315B20]" : "bg-[#FFF4D8] text-[#70551B]"}`}>{post.status}</span></span><span className="mt-1 block text-xs text-[#6D775F]">{post.category} · {new Date(post.updatedAt).toLocaleDateString()}</span></button></li>)}</ul> : <p className="px-4 py-8 text-center text-sm leading-6 text-[#6D775F]">No articles yet. Start with your first draft.</p>}</aside>

        <section className="min-w-0 rounded-2xl border border-[#E7E8D9] bg-white p-4 shadow-[0_6px_24px_rgba(38,53,31,.035)] sm:p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0E8] pb-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#4F7D32]">{postId ? "Editing article" : "New article"}</p><h2 className="mt-1 text-lg font-semibold">Article content</h2></div><div className="flex items-center gap-2"><button onClick={() => setShowPreview((open) => !open)} className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E7E8D9] px-3 text-sm font-medium hover:border-[#4F7D32]"><Eye size={15} />{showPreview ? "Edit" : "Preview"}</button>{postId && <button onClick={deletePost} disabled={saving} aria-label="Delete article" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#F4C2B7] text-[#9E2717] hover:bg-[#FCEBE7]"><Trash2 size={16} /></button>}</div></div>
          {showPreview ? <div className="mx-auto max-w-3xl">{form.coverImage && <figure className="mb-6"><img src={form.coverImage} alt={form.coverAlt || ""} title={form.coverTitle || undefined} className="max-h-80 w-full rounded-2xl object-cover" />{form.coverCaption && <figcaption className="mt-2 text-center text-sm text-[#6D775F]">{form.coverCaption}</figcaption>}</figure>}<p className="text-sm font-semibold text-[#4F7D32]">{form.category}</p><h1 className="mt-2 text-3xl font-semibold">{form.title || "Article title preview"}</h1><p className="mt-3 text-[#59624D]">{form.excerpt}</p><div className="mt-7"><BlogContent content={form.content || "Your article preview will appear here."} /></div></div> : <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_320px]"><div className="min-w-0 space-y-4">
            <label className="block"><span className={labelClass}>Article title *</span><input required maxLength={180} value={form.title} onChange={(event) => changeTitle(event.target.value)} className={inputClass} placeholder="Write a clear, useful headline" /></label>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]"><label className="block"><span className={labelClass}>URL slug *</span><div className="flex min-h-11 items-center rounded-xl border border-[#E7E8D9] bg-[#F7F8F3] px-3.5 text-sm"><span className="shrink-0 text-[#8A927F]">/blogs/</span><input required value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: slugify(event.target.value) }))} className="min-w-0 flex-1 bg-transparent outline-none" placeholder="your-article-slug" /></div></label><label className="block"><span className={labelClass}>Category</span><input maxLength={80} value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className={inputClass} placeholder="SEO Guides" /></label></div>
            <label className="block"><span className={labelClass}>Short summary</span><textarea rows={2} maxLength={320} value={form.excerpt} onChange={(event) => setForm((current) => ({ ...current, excerpt: event.target.value }))} className={`${inputClass} resize-y`} placeholder="A useful summary shown on the blog listing and in search snippets." /><span className="mt-1 block text-right text-[11px] text-[#8A927F]">{form.excerpt.length}/320</span></label>
            <div className="grid gap-3 rounded-xl border border-[#E7E8D9] bg-[#FCFDFB] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"><label className="block"><span className={labelClass}>Image URL</span><input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} className={inputClass} placeholder="https://.../image.jpg" /></label><label className="block"><span className={labelClass}>Image description</span><input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} className={inputClass} placeholder="Describe the image" /></label><button type="button" onClick={insertImage} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#D9E8CE] bg-white px-3 text-sm font-semibold text-[#3D6428] hover:bg-[#EDF6E7]"><FilePlus2 size={15} /> Insert URL</button><label className={`inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#D9E8CE] bg-white px-3 text-sm font-semibold text-[#3D6428] hover:bg-[#EDF6E7] sm:col-span-3 sm:w-fit ${uploading || !imageAlt.trim() ? "cursor-not-allowed opacity-60" : ""}`}><Upload size={15} />{uploading ? "Uploading…" : "Upload article image"}<input type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/avif" disabled={uploading || !imageAlt.trim()} className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void uploadImage(file, "article"); }} /></label><p className="text-xs leading-5 text-[#6D775F] sm:col-span-3"><FileImage size={13} className="mr-1 inline" />Upload a JPG, PNG, GIF, WebP or AVIF file up to 5 MB, or insert an existing image URL. Images are added with alt text.</p></div>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="block"><span className={labelClass}>Featured image URL</span><input type="url" value={form.coverImage} onChange={(event) => setForm((current) => ({ ...current, coverImage: event.target.value }))} className={inputClass} placeholder="Paste an image URL or upload a file" /></label><label className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#D9E8CE] bg-white px-4 text-sm font-semibold text-[#3D6428] hover:bg-[#EDF6E7] ${uploading ? "cursor-not-allowed opacity-60" : ""}`}><Upload size={15} />{uploading ? "Uploading…" : "Upload featured image"}<input type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/avif" disabled={uploading} className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void uploadImage(file, "cover"); }} /></label></div>
            {form.coverImage && <div className="grid gap-3 rounded-xl border border-[#E7E8D9] bg-[#FCFDFB] p-3 sm:grid-cols-[120px_minmax(0,1fr)]"><img src={form.coverImage} alt={form.coverAlt || "Featured image preview"} title={form.coverTitle || undefined} className="h-24 w-full rounded-lg bg-[#F1F4EC] object-cover sm:w-[120px]" /><div className="grid gap-3"><label className="block"><span className={labelClass}>Image alt text *</span><input value={form.coverAlt} onChange={(event) => setForm((current) => ({ ...current, coverAlt: event.target.value }))} className={inputClass} placeholder="Describe what the image shows" /><span className="mt-1 block text-[11px] text-[#78816F]">Accessibility text and the image description search engines can read.</span></label><label className="block"><span className={labelClass}>Image title</span><input maxLength={180} value={form.coverTitle} onChange={(event) => setForm((current) => ({ ...current, coverTitle: event.target.value }))} className={inputClass} placeholder="Short descriptive image title" /></label><label className="block"><span className={labelClass}>Image caption</span><input maxLength={300} value={form.coverCaption} onChange={(event) => setForm((current) => ({ ...current, coverCaption: event.target.value }))} className={inputClass} placeholder="Optional caption shown below the image" /></label></div></div>}
            <label className="block"><span className={labelClass}>Article body * · Markdown supported</span><textarea required rows={20} maxLength={100000} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} className={`${inputClass} min-h-[380px] resize-y font-mono text-[13px] leading-6`} placeholder={"Start with a useful introduction…\n\n## Add a section heading\n\nWrite clear paragraphs, use **bold text**, add links as [descriptive text](https://example.com), and create bullet points with - ."} /><span className="mt-1 block text-right text-xs text-[#6D775F]">{words.toLocaleString()} words</span></label>
          </div>

          <aside className="space-y-4"><section className="rounded-2xl border border-[#D9E8CE] bg-[#F7FBF4] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#6D775F]">On-page SEO check</p><h3 className="mt-1 text-2xl font-semibold">{score}<span className="text-sm font-medium text-[#6D775F]">/100</span></h3></div><span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${score >= 80 ? "bg-[#E4F2DA] text-[#3D6428]" : "bg-[#FFF1CB] text-[#8A6115]"}`}><BadgeCheck size={22} /></span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E7E8D9]"><div className="h-full rounded-full bg-[#4F7D32] transition-all" style={{ width: `${score}%` }} /></div><ul className="mt-4 space-y-3">{seoChecks.map((item) => <li key={item.label} className="flex items-start gap-2 text-xs"><span className={`mt-0.5 ${item.ok ? "text-[#4F7D32]" : "text-[#B07818]"}`}>{item.ok ? <Check size={14} /> : <CircleAlert size={14} />}</span><span className="min-w-0 flex-1"><span className="block font-medium text-[#374332]">{item.label}</span><span className="mt-0.5 block text-[#78816F]">{item.detail}</span></span></li>)}</ul><p className="mt-4 border-t border-[#D9E8CE] pt-3 text-[11px] leading-5 text-[#6D775F]">Guidance only. Search engines decide how pages rank and display snippets.</p></section>
            <section className="space-y-3 rounded-2xl border border-[#E7E8D9] bg-white p-4"><div><p className={labelClass}>Search appearance</p><p className="text-[11px] text-[#6D775F]">Set the main phrase and social search metadata.</p></div><label className="block"><span className="mb-1 block text-xs font-medium text-[#59624D]">Focus keyword</span><input maxLength={100} value={form.focusKeyword} onChange={(event) => setForm((current) => ({ ...current, focusKeyword: event.target.value }))} className={inputClass} placeholder="guest posting strategy" /></label><label className="block"><span className="mb-1 block text-xs font-medium text-[#59624D]">Meta title</span><input maxLength={70} value={form.metaTitle} onChange={(event) => setForm((current) => ({ ...current, metaTitle: event.target.value }))} className={inputClass} placeholder={form.title || "Search title"} /><span className="mt-1 block text-right text-[10px] text-[#8A927F]">{(form.metaTitle || form.title).length}/60</span></label><label className="block"><span className="mb-1 block text-xs font-medium text-[#59624D]">Meta description</span><textarea rows={3} maxLength={200} value={form.metaDescription} onChange={(event) => setForm((current) => ({ ...current, metaDescription: event.target.value }))} className={`${inputClass} resize-y`} placeholder={form.excerpt || "Describe this article for search results"} /><span className="mt-1 block text-right text-[10px] text-[#8A927F]">{(form.metaDescription || form.excerpt).length}/160</span></label><div className="rounded-xl border border-[#E7E8D9] bg-[#F7F8F3] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#6D775F]">Search result preview</p><p className="mt-2 truncate text-lg leading-6 text-[#1A0DAB]">{form.metaTitle || form.title || "Your article title"}</p><p className="mt-0.5 truncate text-xs text-[#315522]">guestpostings.io › blogs › {form.slug || "article-url"}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-[#59624D]">{form.metaDescription || form.excerpt || "Your article description will appear here in search results."}</p></div><label className="block"><span className="mb-1 block text-xs font-medium text-[#59624D]">Author</span><input maxLength={80} value={form.author} onChange={(event) => setForm((current) => ({ ...current, author: event.target.value }))} className={inputClass} /></label><label className="block"><span className="mb-1 block text-xs font-medium text-[#59624D]">Tags · comma separated</span><input value={form.tags} onChange={(event) => setForm((current) => ({ ...current, tags: event.target.value }))} className={inputClass} placeholder="link building, SEO" /></label></section>
            {form.coverImage && <img src={form.coverImage} alt="Featured image preview" className="h-36 w-full rounded-2xl border border-[#E7E8D9] object-cover" />}
            <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-1"><button type="button" disabled={saving} onClick={() => savePost("draft")} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#D5DDCB] bg-white px-4 text-sm font-semibold text-[#315522] hover:bg-[#F7FBF4] disabled:opacity-60">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save draft</button><button type="button" disabled={saving} onClick={() => savePost("published")} className="blog-primary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-4 text-sm font-semibold text-white hover:bg-[#3D6428] disabled:opacity-60">{saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Publish article</button></div>
            {postId && form.status === "published" && <Link href={`/blogs/${form.slug}`} target="_blank" className="inline-flex w-full items-center justify-center gap-2 text-sm font-semibold text-[#3D6428] hover:underline">Open published page <ArrowUpRight size={14} /></Link>}
          </aside></div>}
        </section>
      </div>
    </div>
  </main>;
}
