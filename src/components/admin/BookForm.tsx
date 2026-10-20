import { useEffect, useRef, useState } from "react";
import { FileText, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { BookCover } from "@/components/books/BookCard";
import { inspectPdf, type BookFormValues } from "@/lib/admin-ebooks";
import { formatBytes, titleFromFilename, validateCover, validatePdf, type Ebook } from "@/lib/ebooks";

export interface BookFormSubmit {
  values: BookFormValues;
  pdf: File | null;
  cover: Blob | null;
  removeCover: boolean;
  pageCount: number | null;
  onProgress: (pct: number) => void;
}

export function BookForm({ book, onSubmit }: { book?: Ebook; onSubmit: (s: BookFormSubmit) => Promise<void> }) {
  const [values, setValues] = useState<BookFormValues>({
    title: book?.title ?? "",
    author: book?.author ?? "Tanvir Rahman Evan",
    description: book?.description ?? "",
    category: book?.category ?? "",
    tags: book?.tags.join(", ") ?? "",
    language: book?.language ?? "English",
    is_published: book?.is_published ?? false,
    is_featured: book?.is_featured ?? false,
    allow_download: book?.allow_download ?? false,
  });
  const [pdf, setPdf] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [cover, setCover] = useState<Blob | null>(null);
  const [coverIsAuto, setCoverIsAuto] = useState(false);
  const [removeCover, setRemoveCover] = useState(false);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!cover) { setCoverPreview(null); return undefined; }
    const u = URL.createObjectURL(cover);
    setCoverPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [cover]);

  const set = <K extends keyof BookFormValues>(k: K, v: BookFormValues[K]) => setValues((s) => ({ ...s, [k]: v }));

  const pickPdf = async (file: File | undefined) => {
    if (!file) return;
    const err = validatePdf(file);
    if (err) { toast.error(err); return; }
    setError(null);
    setInspecting(true);
    try {
      const info = await inspectPdf(file);
      setPdf(file);
      setPageCount(info.pageCount);
      const hasCover = !!book?.cover_image_path && !removeCover;
      if (info.cover && (!cover || coverIsAuto) && !hasCover) {
        setCover(info.cover);
        setCoverIsAuto(true);
      }
    } catch (e) {
      toast.error((e as Error).message);
      if (pdfInput.current) pdfInput.current.value = "";
    } finally {
      setInspecting(false);
    }
  };

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    const err = validateCover(file);
    if (err) { toast.error(err); return; }
    setCover(file);
    setCoverIsAuto(false);
    setRemoveCover(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!book && !pdf) { setError("Please choose a PDF file to upload."); return; }
    setSubmitting(true);
    setError(null);
    setProgress(pdf ? 0 : null);
    try {
      await onSubmit({ values, pdf, cover, removeCover, pageCount, onProgress: setProgress });
    } catch (err) {
      setError((err as Error).message || "Something went wrong. Nothing was saved.");
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  };

  const placeholderTitle = titleFromFilename(pdf?.name ?? book?.original_filename) || "Untitled";

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[1fr_260px]">
      <div className="space-y-6">
        <section className="rounded-xl border border-border bg-card p-5">
          <Label className="text-base">PDF file {book ? "" : <span className="text-destructive">*</span>}</Label>
          <input ref={pdfInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => pickPdf(e.target.files?.[0])} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={() => pdfInput.current?.click()} disabled={inspecting || submitting}>
              {inspecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {pdf ? "Choose another PDF" : book ? "Replace PDF" : "Choose PDF"}
            </Button>
            <p className="text-sm text-muted-foreground">
              {pdf ? `${pdf.name} · ${formatBytes(pdf.size)}${pageCount ? ` · ${pageCount} pages` : ""}`
                : book ? `Current: ${book.original_filename ?? "PDF"} · ${formatBytes(book.file_size)}`
                : "Up to 50 MB"}
            </p>
          </div>
          {progress !== null && (
            <div className="mt-4">
              <Progress value={progress} />
              <p className="mt-1 text-xs text-muted-foreground">Uploading… {progress}%</p>
            </div>
          )}
        </section>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Title" hint="Leave blank to use the file name">
            <Input value={values.title} onChange={(e) => set("title", e.target.value)} placeholder={placeholderTitle} />
          </Field>
          <Field label="Author"><Input value={values.author} onChange={(e) => set("author", e.target.value)} /></Field>
          <Field label="Category"><Input value={values.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Self-growth" /></Field>
          <Field label="Language"><Input value={values.language} onChange={(e) => set("language", e.target.value)} /></Field>
        </div>
        <Field label="Description"><Textarea rows={5} value={values.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Tags" hint="Comma separated"><Input value={values.tags} onChange={(e) => set("tags", e.target.value)} placeholder="mindset, habits" /></Field>

        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          <Toggle label="Published" hint="Visible in the public library" checked={values.is_published} onChange={(v) => set("is_published", v)} />
          <Toggle label="Featured" hint="Highlighted on the home page" checked={values.is_featured} onChange={(v) => set("is_featured", v)} />
          <Toggle label="Allow PDF download" hint="Show a Download button to readers" checked={values.allow_download} onChange={(v) => set("allow_download", v)} />
        </div>

        {error && <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="flex gap-3">
          <Button type="submit" size="lg" disabled={submitting || inspecting}>
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : book ? "Save changes" : "Upload book"}
          </Button>
        </div>
      </div>

      <aside className="space-y-3">
        <Label className="text-base">Cover</Label>
        {coverPreview ? (
          <img src={coverPreview} alt="Cover preview" className="aspect-[2/3] w-full rounded-sm object-cover shadow-book" />
        ) : book && !removeCover ? (
          <BookCover book={book} />
        ) : (
          <div className="flex aspect-[2/3] items-center justify-center rounded-sm border border-dashed border-border bg-muted text-center text-xs text-muted-foreground">No cover — a styled cover will be shown</div>
        )}
        {coverIsAuto && cover && <p className="text-xs text-muted-foreground">Generated from page 1 of the PDF.</p>}
        <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={(e) => pickCover(e.target.files?.[0])} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => coverInput.current?.click()}><ImagePlus className="h-4 w-4" /> Upload image</Button>
          {(cover || (book?.cover_image_path && !removeCover)) && (
            <Button type="button" size="sm" variant="ghost" onClick={() => { setCover(null); setCoverIsAuto(false); setRemoveCover(true); if (coverInput.current) coverInput.current.value = ""; }}>Remove</Button>
          )}
        </div>
      </aside>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium leading-none">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 p-4">
      <span>
        <span className="block text-sm font-medium text-foreground">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
