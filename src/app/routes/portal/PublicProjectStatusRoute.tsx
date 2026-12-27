import { useEffect } from 'react';
import { useParams } from 'react-router';
import { SafeExternalLink } from '@/components/ui/safe-external-link';
import { usePublicProjectStatus } from '@/features/files';
import { ExternalLink, FolderOpen } from 'lucide-react';

export function PublicProjectStatusRoute() {
  const {token}=useParams<{token:string}>();
  const {data,isLoading,error}=usePublicProjectStatus(token);
  useEffect(()=>{
    const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.append(robots);
    const referrer=document.createElement('meta');referrer.name='referrer';referrer.content='no-referrer';document.head.append(referrer);
    return ()=>{robots.remove();referrer.remove();};
  },[]);
  return <main className="min-h-dvh bg-background text-text-primary px-4 py-8 sm:px-6">
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="border-b border-border pb-4 flex gap-3 items-center">
        <span className="rounded-lg bg-surface border border-border p-3"><FolderOpen className="h-5 w-5"/></span>
        <div><h1 className="text-xl font-semibold">Shared items</h1><p className="text-xs text-text-secondary">Read-only access to the items selected for this link.</p></div>
      </header>
      {isLoading?<p role="status" className="text-sm text-text-muted">Loading shared items…</p>:error||!data?<div role="alert" className="rounded-xl border border-border bg-surface p-5 space-y-2">
        <h2 className="font-semibold">Link unavailable</h2><p className="text-sm text-text-secondary">This link may be invalid, expired or revoked. Ask the sender for a new link.</p>
      </div>:<ul className="rounded-xl border border-border bg-surface divide-y divide-border">
        {data.items.map(item=><li key={item.kind+':'+item.id} className="p-4 space-y-2">
          <span className="text-xs text-text-muted capitalize">{item.kind==='stage'?'Milestone':item.kind}</span>
          <h2 className="text-sm font-semibold break-words">{item.label}</h2>
          {item.kind==='file'?<SafeExternalLink href={item.href} data-testid={'public-file-download-'+item.id} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm font-semibold hover:bg-surface-muted">
            Open file <ExternalLink className="h-4 w-4"/></SafeExternalLink>:<p className="text-xs text-text-secondary capitalize">{item.status.replaceAll('_',' ')}
              {item.kind==='session'? ' · '+item.date+(item.start_time?' · '+item.start_time.slice(0,5)+(item.end_time?'–'+item.end_time.slice(0,5):''):''):null}
              {item.kind==='deliverable'&&item.deadline?' · Due '+item.deadline:null}</p>}
        </li>)}
      </ul>}
    </div>
  </main>;
}
