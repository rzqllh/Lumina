import { useModalFocus } from '@/components/ui/use-modal-focus';
import { useEffect, useRef, useState } from 'react';
import { useGenerateBriefShareLink } from '../hooks/use-brief-mutations';
import { revokeProjectShareLinkRpc } from '@/features/files';
import { X, Share2, ExternalLink } from 'lucide-react';

interface Props { isOpen:boolean; onClose:()=>void; projectId:string }

export function ShareBriefLinkModal({isOpen,onClose,projectId}:Props) {
  const generate=useGenerateBriefShareLink();
  const [url,setUrl]=useState<string|null>(null);
  const [linkId,setLinkId]=useState<string|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [copied,setCopied]=useState(false);
  const [revoking,setRevoking]=useState(false);
  const generation=useRef(0);
  const modalRef=useModalFocus(isOpen,onClose);
  useEffect(()=>{
    generation.current+=1;setUrl(null);setLinkId(null);setError(null);setCopied(false);
  },[isOpen,projectId]);
  if(!isOpen)return null;
  const pending=generate.isPending||revoking;
  async function create() {
    const request=generation.current;
    setError(null);
    try{
      const result=await generate.mutateAsync(projectId);
      if(request!==generation.current)return;
      setLinkId(result.link_id);
      setUrl(result.raw_token?window.location.origin+'/brief/'+encodeURIComponent(result.raw_token):null);
    }catch(err){if(request===generation.current)setError(err instanceof Error?err.message:'Could not create the brief link.');}
  }
  async function revoke(){
    if(!linkId)return;
    const request=generation.current;
    setRevoking(true);setError(null);
    try {await revokeProjectShareLinkRpc(linkId);if(request===generation.current){setLinkId(null);setUrl(null);setCopied(false);}}
    catch(err){if(request===generation.current)setError(err instanceof Error?err.message:'Could not revoke the brief link.');}
    finally{setRevoking(false);}
  }
  async function copy(){
    if(!url)return;
    try {await navigator.clipboard.writeText(url);setCopied(true);}
    catch {setError('Copy failed. Select and copy the link manually.');}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
    <div ref={modalRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="brief-share-title" data-testid="share-brief-link-modal"
      className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-border bg-surface p-5 shadow-sheet space-y-5">
      <header className="flex justify-between items-start gap-3 border-b border-border pb-3">
        <div><h2 id="brief-share-title" className="text-base font-semibold flex items-center gap-2"><Share2 className="h-4 w-4 text-primary-text"/>Share brief intake</h2>
          <p className="mt-1 text-xs text-text-secondary">Create a separate link for this questionnaire. This is not a link to the project workspace.</p></div>
        <button type="button" onClick={onClose} aria-label="Close modal" className="p-2 rounded-lg hover:bg-surface-muted"><X className="h-4 w-4"/></button>
      </header>
      <div className="space-y-2 text-sm">
        <p className="font-semibold">What the recipient can do</p>
        <p className="text-xs text-text-secondary">View questions marked for client access and submit answers for your review. Internal-only questions and project records remain private.</p>
      </div>
      {!linkId?<button type="button" onClick={()=>void create()} disabled={pending} className="w-full rounded-lg bg-primary px-4 py-2.5 font-semibold text-sm text-primary-foreground disabled:opacity-50">{generate.isPending?'Checking…':'Create brief link'}</button>:null}
      {url?<section className="space-y-2 rounded-lg border border-border p-3">
        <p className="text-xs font-semibold">Copy this address now. The original link is not stored.</p>
        <div className="flex gap-2"><input readOnly value={url} aria-label="Brief share link" data-testid="share-url-input" className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2 py-2 text-xs"/>
          <button type="button" onClick={()=>void copy()} data-testid="copy-link-btn" className="rounded-lg bg-primary text-primary-foreground px-3 text-xs font-semibold">{copied?'Copied':'Copy'}</button></div>
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary-text inline-flex items-center gap-1"><ExternalLink className="w-3 h-3"/>Preview intake</a>
      </section>:linkId?<p className="text-xs bg-surface-muted p-3 rounded-lg">A brief link is already active. Lumina does not keep its original address. Revoke it if you need to create a replacement.</p>:null}
      {linkId?<button type="button" disabled={pending} onClick={()=>void revoke()} className="px-3 py-2 rounded-lg border border-status-danger-border text-status-danger-text text-xs font-semibold disabled:opacity-50">{revoking?'Revoking…':'Revoke brief link'}</button>:null}
      {error?<p role="alert" className="text-xs text-status-danger-text bg-status-danger-subtle rounded-lg p-3">{error}</p>:null}
    </div>
  </div>;
}
