'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bold, Italic, Underline, Strikethrough, Heading2, Heading3,
  List, ListOrdered, Quote, Link as LinkIcon, Image as ImageIcon,
  Film, Minus, Undo2, Redo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ImagePicker } from '@/components/admin/image-picker';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

function insertHtmlAtRange(editor: HTMLDivElement, savedRange: Range | null, html: string) {
  const selection = window.getSelection();
  const range = savedRange?.cloneRange() ?? null;
  if (range && editor.contains(range.commonAncestorContainer)) {
    editor.focus();
    selection?.removeAllRanges();
    selection?.addRange(range);
    range.deleteContents();
    const fragment = range.createContextualFragment(html);
    const lastNode = fragment.lastChild;
    range.insertNode(fragment);
    if (lastNode) {
      range.setStartAfter(lastNode);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    return true;
  }

  editor.focus();
  const fallback = document.createRange();
  fallback.selectNodeContents(editor);
  fallback.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(fallback);
  const fragment = fallback.createContextualFragment(html);
  const lastNode = fragment.lastChild;
  fallback.insertNode(fragment);
  if (lastNode) {
    fallback.setStartAfter(lastNode);
    fallback.collapse(true);
    selection?.removeAllRanges();
    selection?.addRange(fallback);
  }
  return true;
}

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [embedUrl, setEmbedUrl] = useState('');
  const [showEmbedDialog, setShowEmbedDialog] = useState(false);
  const [embedError, setEmbedError] = useState('');

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value]);

  const rememberSelection = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const handleInput = useCallback(() => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
      rememberSelection();
    }
  }, [onChange, rememberSelection]);

  const execCommand = useCallback((command: string, arg?: string) => {
    editorRef.current?.focus();
    if (savedRangeRef.current) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(savedRangeRef.current);
    }
    document.execCommand(command, false, arg);
    handleInput();
  }, [handleInput]);

  const handleLink = useCallback(() => {
    const url = window.prompt('Enter a full https:// link');
    if (!url) return;
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return;
      execCommand('createLink', parsed.toString());
    } catch {
      window.alert('Please enter a valid web address.');
    }
  }, [execCommand]);

  const handleInsertImage = useCallback((url: string) => {
    if (!url || !editorRef.current) return;
    const alt = window.prompt('Alt text (describe the image)') || '';
    const caption = window.prompt('Caption (optional)') || '';
    const html = `<figure class="my-6"><img src="${escapeAttr(url)}" alt="${escapeAttr(alt)}" class="w-full rounded-lg" loading="lazy" />${caption ? `<figcaption class="mt-2 text-center text-sm text-muted-foreground">${escapeHtml(caption)}</figcaption>` : ''}</figure><p><br></p>`;
    insertHtmlAtRange(editorRef.current, savedRangeRef.current, html);
    handleInput();
    setShowImagePicker(false);
  }, [handleInput]);

  const handleEmbed = useCallback(() => {
    const url = embedUrl.trim();
    if (!url) return;
    const embed = buildEmbedHtml(url);
    if (!embed) {
      setEmbedError('Unsupported or invalid URL. Supported: YouTube, TikTok, Instagram, Facebook, X (Twitter), Vimeo.');
      return;
    }
    if (!editorRef.current) return;
    const withFallback = embed.html + `<p class="my-2 text-xs text-muted-foreground"><a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" class="text-primary underline">View original post on platform</a></p><p><br></p>`;
    insertHtmlAtRange(editorRef.current, savedRangeRef.current, withFallback);
    handleInput();
    setShowEmbedDialog(false);
    setEmbedUrl('');
    setEmbedError('');
  }, [embedUrl, handleInput]);

  const toolbarButtons = [
    { icon: Bold, command: 'bold', label: 'Bold' },
    { icon: Italic, command: 'italic', label: 'Italic' },
    { icon: Underline, command: 'underline', label: 'Underline' },
    { icon: Strikethrough, command: 'strikeThrough', label: 'Strikethrough' },
    { icon: Heading2, command: 'formatBlock', arg: '<h2>', label: 'Heading 2' },
    { icon: Heading3, command: 'formatBlock', arg: '<h3>', label: 'Heading 3' },
    { icon: List, command: 'insertUnorderedList', label: 'Bullet list' },
    { icon: ListOrdered, command: 'insertOrderedList', label: 'Numbered list' },
    { icon: Quote, command: 'formatBlock', arg: '<blockquote>', label: 'Quote' },
    { icon: Minus, command: 'insertHorizontalRule', label: 'Divider' },
    { icon: Undo2, command: 'undo', label: 'Undo' },
    { icon: Redo2, command: 'redo', label: 'Redo' },
  ];

  return (
    <div className="rounded-lg border border-border bg-background">
      <div className="flex flex-wrap gap-1 border-b border-border p-2">
        {toolbarButtons.map((btn) => (
          <Button
            key={btn.label}
            type="button"
            variant="ghost"
            size="sm"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => execCommand(btn.command, btn.arg)}
            aria-label={btn.label}
            title={btn.label}
            className="h-8 w-8 p-0"
          >
            <btn.icon className="h-4 w-4" />
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onMouseDown={(event) => { rememberSelection(); event.preventDefault(); }}
          onClick={() => setShowImagePicker(true)}
          aria-label="Insert image"
          title="Insert image"
          className="h-8 px-2 text-xs"
        >
          <ImageIcon className="mr-1 h-4 w-4" /> Image
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onMouseDown={(event) => { rememberSelection(); event.preventDefault(); }}
          onClick={() => setShowEmbedDialog(true)}
          aria-label="Embed video or social post"
          title="Embed video or social post"
          className="h-8 px-2 text-xs"
        >
          <Film className="mr-1 h-4 w-4" /> Embed
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => execCommand('removeFormat')}
          className="h-8 px-2 text-xs"
        >
          Clear format
        </Button>
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Article content editor"
        className="min-h-[220px] p-3 text-sm outline-none [&_h2]:my-4 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:my-3 [&_h3]:text-lg [&_h3]:font-semibold [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_blockquote]:italic [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-primary [&_a]:underline"
        onInput={handleInput}
        onKeyUp={rememberSelection}
        onMouseUp={rememberSelection}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        data-placeholder={placeholder}
      />
      {!value && !isFocused && (
        <div className="pointer-events-none -mt-[220px] min-h-[220px] p-3 text-sm text-muted-foreground">
          {placeholder}
        </div>
      )}

      {showImagePicker && (
        <div className="border-t border-border p-3">
          <ImagePicker value="" onChange={handleInsertImage} label="Insert image" />
          <div className="mt-2 flex justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowImagePicker(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {showEmbedDialog && (
        <div className="space-y-2 border-t border-border p-3">
          <label className="text-xs font-medium">Paste a public video/post URL</label>
          <input
            type="url"
            value={embedUrl}
            onChange={(e) => setEmbedUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          {embedError && <p className="text-xs text-destructive">{embedError}</p>}
          <p className="text-xs text-muted-foreground">Supported: YouTube, TikTok, Instagram posts/Reels, Facebook videos/posts, X (Twitter), Vimeo.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => { setShowEmbedDialog(false); setEmbedUrl(''); setEmbedError(''); }}>Cancel</Button>
            <Button type="button" size="sm" onClick={handleEmbed}>Insert embed</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default RichTextEditor;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}
interface EmbedResult { html: string }
function buildEmbedHtml(rawUrl: string): EmbedResult | null {
  let url: URL;
  try { url = new URL(rawUrl.trim()); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
    let id = '';
    if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
    else if (url.pathname.startsWith('/watch')) id = url.searchParams.get('v') ?? '';
    else if (url.pathname.startsWith('/embed/')) id = url.pathname.split('/')[2] ?? '';
    else if (url.pathname.startsWith('/shorts/')) id = url.pathname.split('/')[2] ?? '';
    if (!/^[a-zA-Z0-9_-]{6,20}$/.test(id)) return null;
    return { html: responsiveIframe(`https://www.youtube.com/embed/${encodeURIComponent(id)}`, 'YouTube video') };
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = url.pathname.match(/\/(\d+)/)?.[1];
    if (!id) return null;
    return { html: responsiveIframe(`https://player.vimeo.com/video/${id}`, 'Vimeo video') };
  }
  if (host === 'tiktok.com' || host === 'vm.tiktok.com') {
    const id = url.pathname.match(/\/video\/(\d+)/)?.[1];
    if (!id && host === 'vm.tiktok.com') return fallbackLink(url.toString(), 'TikTok video');
    if (!id) return null;
    return { html: `<div class="my-6 aspect-video w-full overflow-hidden rounded-lg"><iframe src="https://www.tiktok.com/embed/v2/${id}" class="h-full w-full" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen loading="lazy" title="TikTok video"></iframe></div>` };
  }
  if (host === 'instagram.com') {
    const m = url.pathname.match(/\/(p|reel|reels)\/([^/]+)/);
    if (!m) return null;
    const kind = m[1] === 'reel' || m[1] === 'reels' ? 'reel' : 'p';
    return { html: `<div class="my-6 flex justify-center"><iframe src="https://www.instagram.com/${kind}/${encodeURIComponent(m[2])}/embed" class="w-full max-w-[540px] min-h-[400px] rounded-lg border-0" frameborder="0" scrolling="no" loading="lazy" title="Instagram post"></iframe></div>` };
  }
  if (host === 'facebook.com' || host === 'fb.watch' || host === 'm.facebook.com') {
    if (url.pathname.includes('/posts/') || url.pathname.includes('/permalink/')) {
      return { html: `<div class="my-6 flex justify-center"><iframe src="https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(url.toString())}&width=500" class="w-full max-w-[500px] min-h-[300px] rounded-lg border-0" frameborder="0" scrolling="no" allowfullscreen loading="lazy" title="Facebook post"></iframe></div>` };
    }
    return { html: `<div class="my-6 aspect-video w-full overflow-hidden rounded-lg"><iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url.toString())}&show_text=false&width=560" class="h-full w-full rounded-lg border-0" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen loading="lazy" title="Facebook video"></iframe></div>` };
  }
  if (host === 'twitter.com' || host === 'x.com') {
    return { html: `<blockquote class="twitter-tweet my-6" data-theme="dark"><a href="${escapeAttr(url.toString())}"></a></blockquote>` };
  }
  return null;
}
function responsiveIframe(src: string, title: string): string {
  return `<div class="my-6 aspect-video w-full overflow-hidden rounded-lg"><iframe src="${src}" class="h-full w-full rounded-lg border-0" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy" title="${escapeAttr(title)}"></iframe></div>`;
}
function fallbackLink(url: string, label: string): EmbedResult {
  return { html: `<p class="my-4 text-sm"><a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" class="text-primary underline">${escapeHtml(label)}</a> — view on original platform.</p>` };
}
