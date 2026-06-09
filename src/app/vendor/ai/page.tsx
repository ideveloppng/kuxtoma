'use client';

import { useState, useRef } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getStoreByVendorId } from '../../../lib/firestore';
import { useEffect } from 'react';
import type { Store } from '../../../lib/types';
import toast from 'react-hot-toast';

// ─── Tool definitions ─────────────────────────────────────────────────────────

type ToolId = 'description' | 'marketing' | 'whatsapp' | 'pricing' | 'faq';

const TOOLS: { id: ToolId; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    id: 'description',
    label: 'Product Description',
    desc: 'Write compelling descriptions that sell',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
      </svg>
    ),
  },
  {
    id: 'marketing',
    label: 'Marketing Post',
    desc: 'Instagram, Facebook, X captions with hashtags',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M22 2L11 13"/><path d="M22 2L15 22l-4-9-9-4 20-7z"/>
      </svg>
    ),
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Campaign',
    desc: 'Broadcast messages your customers will read',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
    ),
  },
  {
    id: 'pricing',
    label: 'Price Suggestion',
    desc: 'Data-driven pricing for the Nigerian market',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
      </svg>
    ),
  },
  {
    id: 'faq',
    label: 'Customer FAQ',
    desc: 'Pre-written answers to common questions',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
  },
];

// ─── Tool form fields ─────────────────────────────────────────────────────────

function buildPrompt(tool: ToolId, fields: Record<string, string>, store: Store): string {
  const ctx = `Store: "${store.name}" | Category: ${store.category} | Nigerian e-commerce platform`;

  switch (tool) {
    case 'description':
      return `${ctx}

Write a compelling product description for an e-commerce listing.

Product: ${fields.productName}
Price: ${fields.price ? `₦${fields.price}` : 'not specified'}
Key features / details: ${fields.features || 'not specified'}
Target buyer: ${fields.audience || 'general Nigerian shoppers'}

Write 2–3 short paragraphs. Lead with the benefit, not the feature. End with a subtle call to action. Nigerian tone, no fluff.`;

    case 'marketing':
      return `${ctx}

Write a ${fields.platform || 'social media'} marketing post.

What to promote: ${fields.promote}
Tone: ${fields.tone || 'engaging'}
Include hashtags: yes

Keep it punchy. Max 150 words. If Instagram/Facebook, add 5–8 relevant hashtags at the end. Nigerian audience.`;

    case 'whatsapp':
      return `${ctx}

Write a WhatsApp broadcast message for customers.

Offer / announcement: ${fields.offer}
Target audience: ${fields.audience || 'existing customers'}
Call to action: ${fields.cta || 'visit the store'}

Rules: conversational, NOT spammy, max 150 words, no excessive emojis, end with store name "${store.name}". Include the WhatsApp number ${store.whatsappNumber || '[store WhatsApp]'} if relevant.`;

    case 'pricing':
      return `${ctx}

Suggest a retail price for the Nigerian market.

Product: ${fields.productName}
My cost price: ${fields.costPrice ? `₦${fields.costPrice}` : 'not provided'}
Market positioning: ${fields.positioning || 'mid-range'}
Notes: ${fields.notes || 'none'}

Give: (1) recommended price range, (2) a single best price to list, (3) 2-sentence reasoning. Be direct. Use ₦.`;

    case 'faq':
      return `${ctx}

Generate FAQ answers for a ${store.category} store.

Customer questions / topics:
${fields.questions}

Write clear, friendly answers. Nigerian context. Format as:
**Q: [question]**
A: [answer]

Generate answers for each question listed.`;
  }
}

function buildSystem(store: Store): string {
  return `You are an AI business assistant for "${store.name}", a ${store.category} store on Kuxtoma, a Nigerian e-commerce platform. You help vendors with marketing, product content, and business strategy. Write practical, culture-aware content for the Nigerian market. Use ₦ for prices. Be concise and action-oriented.`;
}

// ─── Shared output area ───────────────────────────────────────────────────────

function OutputArea({ text, generating }: { text: string; generating: boolean }) {
  if (!text && !generating) return null;
  return (
    <div className="border border-[#E5E5E5] bg-white">
      <div className="px-5 py-3.5 border-b border-[#E5E5E5] flex items-center justify-between">
        <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Generated Output</p>
        {text && !generating && (
          <button
            onClick={() => { navigator.clipboard.writeText(text); toast.success('Copied!'); }}
            className="text-[9px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-colors flex items-center gap-1"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
            </svg>
            Copy
          </button>
        )}
      </div>
      <div className="px-5 py-5">
        {generating && !text && (
          <div className="flex items-center gap-2 text-[#737373]">
            <span className="w-3 h-3 border-2 border-[#737373] border-t-transparent animate-spin rounded-full" />
            <span className="text-[11px]">Generating…</span>
          </div>
        )}
        <p className="text-sm text-[#0A0A0A] leading-relaxed whitespace-pre-wrap">
          {text}
          {generating && <span className="inline-block w-[2px] h-4 bg-[#0A0A0A] animate-pulse ml-0.5 align-middle" />}
        </p>
      </div>
    </div>
  );
}

// ─── Individual tool forms ────────────────────────────────────────────────────

const ic = 'w-full border border-[#E5E5E5] px-4 py-3 text-sm bg-[#F9F9F9] text-[#0A0A0A] placeholder:text-[#AAAAAA] focus:outline-none focus:border-black transition-colors';
const lc = 'text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1.5 block';
const sc = (options: string[], value: string, onChange: (v: string) => void) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={`${ic} appearance-none`}>
    {options.map((o) => <option key={o} value={o}>{o}</option>)}
  </select>
);

function DescriptionForm({ onGenerate, generating }: { onGenerate: (f: Record<string, string>) => void; generating: boolean }) {
  const [f, setF] = useState({ productName: '', features: '', price: '', audience: '' });
  return (
    <div className="space-y-4">
      <div><label className={lc}>Product Name *</label><input value={f.productName} onChange={(e) => setF(p => ({ ...p, productName: e.target.value }))} placeholder="e.g. Men's Agbada Set" className={ic} /></div>
      <div><label className={lc}>Key Features / Details</label><textarea value={f.features} onChange={(e) => setF(p => ({ ...p, features: e.target.value }))} placeholder="e.g. 100% pure cotton, hand-embroidered, available in sizes S–3XL" rows={3} className={`${ic} resize-none`} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className={lc}>Price (₦) — optional</label><input value={f.price} onChange={(e) => setF(p => ({ ...p, price: e.target.value }))} placeholder="25000" type="number" className={ic} /></div>
        <div><label className={lc}>Target Buyer — optional</label><input value={f.audience} onChange={(e) => setF(p => ({ ...p, audience: e.target.value }))} placeholder="e.g. young professionals" className={ic} /></div>
      </div>
      <button disabled={!f.productName || generating} onClick={() => onGenerate(f)} className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center gap-2">
        {generating && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin rounded-full" />}
        Generate Description
      </button>
    </div>
  );
}

function MarketingForm({ onGenerate, generating }: { onGenerate: (f: Record<string, string>) => void; generating: boolean }) {
  const [f, setF] = useState({ promote: '', platform: 'Instagram', tone: 'Engaging' });
  return (
    <div className="space-y-4">
      <div><label className={lc}>What to Promote *</label><textarea value={f.promote} onChange={(e) => setF(p => ({ ...p, promote: e.target.value }))} placeholder="e.g. 30% off all dresses this weekend, free delivery Lagos" rows={3} className={`${ic} resize-none`} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className={lc}>Platform</label>{sc(['Instagram', 'Facebook', 'X (Twitter)', 'LinkedIn', 'Threads'], f.platform, (v) => setF(p => ({ ...p, platform: v })))}</div>
        <div><label className={lc}>Tone</label>{sc(['Engaging', 'Professional', 'Casual', 'Urgent', 'Playful'], f.tone, (v) => setF(p => ({ ...p, tone: v })))}</div>
      </div>
      <button disabled={!f.promote || generating} onClick={() => onGenerate(f)} className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center gap-2">
        {generating && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin rounded-full" />}
        Generate Post
      </button>
    </div>
  );
}

function WhatsAppForm({ onGenerate, generating }: { onGenerate: (f: Record<string, string>) => void; generating: boolean }) {
  const [f, setF] = useState({ offer: '', audience: '', cta: '' });
  return (
    <div className="space-y-4">
      <div><label className={lc}>Offer / Announcement *</label><textarea value={f.offer} onChange={(e) => setF(p => ({ ...p, offer: e.target.value }))} placeholder="e.g. Buy 2 get 1 free on all shoes, this week only" rows={3} className={`${ic} resize-none`} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className={lc}>Target Audience</label><input value={f.audience} onChange={(e) => setF(p => ({ ...p, audience: e.target.value }))} placeholder="e.g. loyal customers" className={ic} /></div>
        <div><label className={lc}>Call to Action</label><input value={f.cta} onChange={(e) => setF(p => ({ ...p, cta: e.target.value }))} placeholder="e.g. Reply YES to order" className={ic} /></div>
      </div>
      <button disabled={!f.offer || generating} onClick={() => onGenerate(f)} className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center gap-2">
        {generating && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin rounded-full" />}
        Generate Message
      </button>
    </div>
  );
}

function PricingForm({ onGenerate, generating }: { onGenerate: (f: Record<string, string>) => void; generating: boolean }) {
  const [f, setF] = useState({ productName: '', costPrice: '', positioning: 'Mid-range', notes: '' });
  return (
    <div className="space-y-4">
      <div><label className={lc}>Product Name *</label><input value={f.productName} onChange={(e) => setF(p => ({ ...p, productName: e.target.value }))} placeholder="e.g. Handmade leather bag" className={ic} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div><label className={lc}>Your Cost Price (₦)</label><input value={f.costPrice} onChange={(e) => setF(p => ({ ...p, costPrice: e.target.value }))} placeholder="5000" type="number" className={ic} /></div>
        <div><label className={lc}>Market Positioning</label>{sc(['Budget', 'Mid-range', 'Premium', 'Luxury'], f.positioning, (v) => setF(p => ({ ...p, positioning: v })))}</div>
      </div>
      <div><label className={lc}>Additional Notes — optional</label><input value={f.notes} onChange={(e) => setF(p => ({ ...p, notes: e.target.value }))} placeholder="e.g. competitors charge ₦8,000–₦12,000" className={ic} /></div>
      <button disabled={!f.productName || generating} onClick={() => onGenerate(f)} className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center gap-2">
        {generating && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin rounded-full" />}
        Get Price Suggestion
      </button>
    </div>
  );
}

function FaqForm({ onGenerate, generating }: { onGenerate: (f: Record<string, string>) => void; generating: boolean }) {
  const [f, setF] = useState({ questions: '' });
  return (
    <div className="space-y-4">
      <div>
        <label className={lc}>Customer Questions / Topics *</label>
        <textarea value={f.questions} onChange={(e) => setF(p => ({ ...p, questions: e.target.value }))} placeholder={"How long does delivery take?\nDo you accept returns?\nCan I pay on delivery?\nAre sizes true to size?"} rows={6} className={`${ic} resize-none`} />
        <p className="text-[10px] text-[#AAAAAA] mt-1.5">One question per line.</p>
      </div>
      <button disabled={!f.questions.trim() || generating} onClick={() => onGenerate(f)} className="bg-black text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-black/80 transition-colors disabled:opacity-40 flex items-center gap-2">
        {generating && <span className="w-3 h-3 border-2 border-white border-t-transparent animate-spin rounded-full" />}
        Generate FAQ
      </button>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function VendorAIPage() {
  const { user } = useAuth();
  const [store, setStore]         = useState<Store | null>(null);
  const [activeTool, setActiveTool] = useState<ToolId>('description');
  const [output, setOutput]       = useState('');
  const [generating, setGenerating] = useState(false);
  const outputRef                 = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) getStoreByVendorId(user.uid).then(setStore);
  }, [user]);

  // Reset output when switching tools
  function switchTool(id: ToolId) {
    setActiveTool(id);
    setOutput('');
  }

  async function handleGenerate(fields: Record<string, string>) {
    if (!store) return;
    setGenerating(true);
    setOutput('');
    setTimeout(() => outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: buildSystem(store),
          prompt: buildPrompt(activeTool, fields, store),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error ?? 'Generation failed');
        setGenerating(false);
        return;
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let result = '';

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        result += decoder.decode(value, { stream: true });
        setOutput(result);
      }
    } catch {
      toast.error('Something went wrong. Check your API key.');
    } finally {
      setGenerating(false);
    }
  }

  const activeDef = TOOLS.find((t) => t.id === activeTool)!;

  return (
    <div className="space-y-6 w-full max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#737373] mb-1">Vendor Portal</p>
          <h2 className="text-2xl font-bold tracking-tighter text-[#0A0A0A]">AI Assistant</h2>
          <p className="text-sm text-[#737373] mt-1">Your on-demand marketing team, powered by Claude AI.</p>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 border border-[#E5E5E5] bg-white px-3 py-2">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
          <p className="text-[9px] font-bold uppercase tracking-widest text-[#737373]">Claude AI</p>
        </div>
      </div>

      {/* Tool selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            onClick={() => switchTool(tool.id)}
            className={`flex flex-col items-start gap-2 px-4 py-4 border text-left transition-colors ${
              activeTool === tool.id
                ? 'bg-black text-white border-black'
                : 'bg-white border-[#E5E5E5] text-[#737373] hover:border-black hover:text-[#0A0A0A]'
            }`}
          >
            <span className={activeTool === tool.id ? 'text-white' : 'text-[#737373]'}>{tool.icon}</span>
            <span className="text-[10px] font-bold uppercase tracking-widest leading-tight">{tool.label}</span>
          </button>
        ))}
      </div>

      {/* Active tool */}
      <div className="border border-[#E5E5E5] bg-white">
        <div className="px-6 py-5 border-b border-[#E5E5E5]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">{activeDef.label}</p>
          <p className="text-[11px] text-[#737373] mt-0.5">{activeDef.desc}</p>
        </div>
        <div className="px-6 py-5">
          {!store ? (
            <p className="text-sm text-[#737373]">Loading store…</p>
          ) : (
            <>
              {activeTool === 'description' && <DescriptionForm onGenerate={handleGenerate} generating={generating} />}
              {activeTool === 'marketing'   && <MarketingForm   onGenerate={handleGenerate} generating={generating} />}
              {activeTool === 'whatsapp'    && <WhatsAppForm    onGenerate={handleGenerate} generating={generating} />}
              {activeTool === 'pricing'     && <PricingForm     onGenerate={handleGenerate} generating={generating} />}
              {activeTool === 'faq'         && <FaqForm         onGenerate={handleGenerate} generating={generating} />}
            </>
          )}
        </div>
      </div>

      {/* Output */}
      <div ref={outputRef}>
        <OutputArea text={output} generating={generating} />
      </div>
    </div>
  );
}
