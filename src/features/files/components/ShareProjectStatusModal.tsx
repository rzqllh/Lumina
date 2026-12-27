import { useModalFocus } from '@/components/ui/use-modal-focus';
import { useEffect, useRef, useState } from 'react';
import { useGenerateProjectStatusShareLink, useRevokeProjectShareLink } from '../hooks/use-file-mutations';
import { useProjectFileReferences, useProjectShareLinks } from '../hooks/use-files';
import { useProjectStages } from '@/features/project-workflow';
import { useProjectSessions } from '@/features/sessions';
import { useProjectDeliverables } from '@/features/deliverables';
import { safeWebUrl } from '@/lib/safe-url';
import { X, Copy, Check, ExternalLink, Share2 } from 'lucide-react';
import type { ShareItem, ShareExpiry, SelectedShare } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string;
  projectId: string;
}

type Option = ShareItem & { label: string };
const groups = [
  {kind:'file',label:'Files and folders'}, {kind:'stage',label:'Milestones'},
  {kind:'session',label:'Sessions'}, {kind:'deliverable',label:'Deliverables'},
] as const;
const keyOf = (item:ShareItem)=>item.kind+':'+item.id;

export function ShareProjectStatusModal({isOpen,onClose,workspaceId,projectId}:Props) {
  const generate=useGenerateProjectStatusShareLink();
  const revoke=useRevokeProjectShareLink(workspaceId,projectId);
  const list=useProjectShareLinks(projectId,isOpen);
  const enabledWorkspace=isOpen ? workspaceId : '';
  const files=useProjectFileReferences(enabledWorkspace,projectId);
  const stages=useProjectStages(enabledWorkspace,projectId);
  const sessions=useProjectSessions(enabledWorkspace,projectId);
  const deliverables=useProjectDeliverables(enabledWorkspace,projectId);
  const [selected,setSelected]=useState<ShareItem[]>([]);
  const [expiry,setExpiry]=useState<ShareExpiry>(7);
  const [url,setUrl]=useState<string|null>(null);
  const [urlLinkId,setUrlLinkId]=useState<string|null>(null);
  const [copied,setCopied]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const generation=useRef(0);
  const modalRef=useModalFocus(isOpen,onClose);
  useEffect(()=>{
    generation.current+=1;
    setSelected([]);setExpiry(7);setUrl(null);setUrlLinkId(null);setCopied(false);setError(null);
  },[isOpen,projectId,workspaceId]);

  if(!isOpen) return null;
  const options:Option[]=[
    ...(files.data??[]).filter(f=>f.is_client_visible&&f.provider!=='app_storage'&&safeWebUrl(f.url_or_path)).map(f=>({kind:'file' as const,id:f.id,label:f.display_name})),
    ...(stages.data??[]).map(s=>({kind:'stage' as const,id:s.id,label:s.label})),
    ...(sessions.data??[]).map(s=>({kind:'session' as const,id:s.id,label:s.title})),
    ...(deliverables.data??[]).map(d=>({kind:'deliverable' as const,id:d.id,label:d.label})),
  ];
  const pending=generate.isPending||revoke.isPending;
  const loading=[files,stages,sessions,deliverables].some(q=>q.isLoading);
  const loadFailed=[files,stages,sessions,deliverables].some(q=>q.isError);
  const validSelection=selected.filter(item=>options.some(o=>keyOf(o)===keyOf(item)));

  function toggle(item:ShareItem) {
    setSelected(previous=>previous.some(s=>keyOf(s)===keyOf(item))
      ?previous.filter(s=>keyOf(s)!==keyOf(item))
      :previous.length<100?[...previous,{kind:item.kind,id:item.id}]:previous);
  }
  function toggleSection(items: Option[]) {
    const keys=new Set(items.map(keyOf));
    setSelected(previous=>{
      if(items.every(item=>previous.some(s=>keyOf(s)===keyOf(item)))) return previous.filter(s=>!keys.has(keyOf(s)));
      const additions=items.filter(item=>!previous.some(s=>keyOf(s)===keyOf(item))).map(({kind,id})=>({kind,id}));
      return previous.length+additions.length<=100?[...previous,...additions]:previous;
    });
  }
  async function create(items:ShareItem[],expiresInDays:ShareExpiry,replace?:SelectedShare) {
    const request=generation.current;
    setError(null);setCopied(false);
    try {
      const result=await generate.mutateAsync({projectId,items,expiresInDays,...(replace?{replaceLinkId:replace.link_id}:{})});
      if(request!==generation.current)return;
      if(!result.raw_token){setError('The original link is not available. Replace the active link to create a new address.');return;}
      setUrl(window.location.origin+'/share/'+encodeURIComponent(result.raw_token));setUrlLinkId(result.link_id);
      setSelected([]);
    } catch (err) {
      if(request===generation.current)setError(err instanceof Error?err.message:'Could not create the link. Please try again.');
    }
  }
  async function revokeLink(linkId:string) {
    const request=generation.current;
    setError(null);
    try {
      await revoke.mutateAsync(linkId);
      if(request===generation.current&&urlLinkId===linkId){setUrl(null);setUrlLinkId(null);setCopied(false);}
    } catch(err) {
      if(request===generation.current)setError(err instanceof Error?err.message:'Could not revoke the link. Please try again.');
    }
  }
  async function copyLink() {
    if(!url)return;
    try {await navigator.clipboard.writeText(url);setCopied(true);}
    catch {setError('Copy failed. Select and copy the link manually.');}
  }
  return <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
    <div ref={modalRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="share-title"
      data-testid="share-project-status-modal" className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-xl border border-border bg-surface p-5 sm:p-6 shadow-sheet space-y-5 motion-panel-in">
      <header className="flex justify-between items-start gap-3 border-b border-border pb-3">
        <div><h2 id="share-title" className="font-semibold text-text-primary flex items-center gap-2"><Share2 className="h-4 w-4 text-primary-text"/>Share selected items</h2>
          <p className="text-xs text-text-secondary mt-1">Anyone with the link can see the items you choose. No access to your workspace or other project details. Linked file permissions remain with the file provider.</p></div>
        <button type="button" aria-label="Close" onClick={onClose} className="p-2 rounded-lg hover:bg-surface-muted"><X className="h-5 w-5"/></button>
      </header>
      <section aria-labelledby="pick-items-title" className="space-y-3">
        <div className="flex justify-between items-center"><h3 id="pick-items-title" className="text-sm font-semibold">Choose what to share</h3><span className="text-xs text-text-muted">{validSelection.length} selected</span></div>
        {loading?<p role="status" className="text-xs text-text-muted">Loading project items…</p>:null}
        {loadFailed?<p role="alert" className="text-xs text-status-danger-text">Some project items could not be loaded. Refresh and try again.</p>:null}
        {!loading&&!loadFailed&&options.length===0?<p className="text-xs text-text-secondary">No shareable items yet. Attach a file or add a milestone, session or deliverable first.</p>:null}
        <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border">
          {groups.map(group=>{
            const items=options.filter(o=>o.kind===group.kind);
            const count=items.filter(item=>selected.some(s=>keyOf(s)===keyOf(item))).length;
            const allSelected=count===items.length;
            return items.length>0?<fieldset key={group.kind} className="p-3 space-y-1"><legend className="px-1 text-xs font-semibold text-text-muted">{group.label}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-text-muted">{count}/{items.length} selected</span>
                <button type="button" disabled={pending||(!allSelected&&selected.length+items.length-count>100)} onClick={()=>toggleSection(items)}
                  aria-label={(allSelected?'Clear ':'Select all ')+group.label} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-primary-text disabled:opacity-50">{allSelected?'Clear section':'Select section'}</button></div>
              {items.map(item=><label key={keyOf(item)} className="flex items-center gap-2 py-2 text-sm cursor-pointer">
                <input type="checkbox" checked={selected.some(s=>keyOf(s)===keyOf(item))} onChange={()=>toggle(item)} disabled={pending||(!selected.some(s=>keyOf(s)===keyOf(item))&&selected.length>=100)}/>
                <span className="break-words min-w-0">{item.label}</span>
              </label>)}</fieldset>:null;
          })}
        </div>
        <label className="block text-xs font-semibold text-text-muted">Link expiry
          <select className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm" aria-label="Link expiry" value={expiry===null?'none':String(expiry)}
            onChange={e=>setExpiry(e.target.value==='none'?null:Number(e.target.value) as ShareExpiry)}>
            <option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="none">No expiry (until revoked)</option>
          </select>
        </label>
        <button type="button" disabled={pending||loading||loadFailed||!validSelection.length} onClick={()=>void create(validSelection,expiry)}
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{generate.isPending?'Creating…':'Create share link'}</button>
      </section>
      {url?<section aria-label="New share link" className="space-y-2 rounded-lg border border-primary-border bg-primary-subtle p-3">
        <p className="text-xs font-semibold">Copy the link now; it is shown only once.</p>
        <div className="flex gap-2"><input aria-label="Share link" data-testid="status-share-url-input" className="min-w-0 flex-1 bg-surface rounded-lg border border-border p-2 text-xs" readOnly value={url}/>
        <button type="button" onClick={()=>void copyLink()} data-testid="copy-status-link-btn" className="text-xs font-semibold px-3 rounded-lg bg-primary text-primary-foreground flex items-center gap-1">{copied?<Check className="w-4 h-4"/>:<Copy className="w-4 h-4"/>}{copied?'Copied':'Copy'}</button></div>
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary-text"><ExternalLink className="w-3 h-3"/>Preview link</a>
      </section>:null}
      {error?<p role="alert" className="rounded-lg bg-status-danger-subtle p-3 text-sm text-status-danger-text">{error}</p>:null}
      <section aria-labelledby="active-share-title" className="border-t border-border pt-3 space-y-3">
        <div><h3 id="active-share-title" className="text-sm font-semibold">Active share links</h3>
          <p className="text-xs text-text-muted">Lumina does not store the original link. Replacing or revoking a link stops access through the old address.</p>
        </div>
        {list.isLoading?<p role="status" className="text-xs">Loading active links…</p>:list.isError?<p role="alert" className="text-xs">Could not load active links.</p>:!list.data?.length?<p className="text-xs text-text-muted">No active links for this project.</p>:list.data.map(link=>{
          const items=link.items.filter(i=>options.some(o=>keyOf(o)===keyOf(i)));
          return <div key={link.link_id} className="rounded-lg border border-border p-3 flex flex-wrap gap-2 justify-between items-center text-xs">
            <div className="min-w-0 flex-1"><p className="font-semibold">{items.length?items.map(i=>options.find(o=>keyOf(i)===keyOf(o))?.label).join(', '):'Items no longer available'}</p>
            <p className="text-text-muted mt-1">{link.expires_at?'Expires '+new Date(link.expires_at).toLocaleString():'No expiry'}</p></div>
            <button type="button" disabled={pending||!items.length||loading||loadFailed} onClick={()=>void create(items,expiry,link)} className="border border-border rounded-lg px-2 py-2 disabled:opacity-50">Replace link</button>
            <button type="button" disabled={pending} onClick={()=>void revokeLink(link.link_id)} className="border border-status-danger-border text-status-danger-text rounded-lg px-2 py-2 disabled:opacity-50">Revoke link</button>
          </div>;
        })}
      </section>
    </div>
  </div>;
}
