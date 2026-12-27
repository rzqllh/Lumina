import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { admissionEmailSchema, changeAdmission, fetchAdmissions } from '@/features/admissions';

export function AccessAdmissionsRoute() {
  const { session } = useAuth();
  if (!session?.isDevAdmin) return (
    <section className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-6 space-y-3">
      <h1 className="text-xl font-semibold text-text-primary">Access restricted</h1>
      <p className="text-sm text-text-secondary">Only the developer account manages admissions. Your own workspace is unaffected.</p>
      <Button asChild variant="outline"><Link to="/settings">Back to settings</Link></Button>
    </section>
  );
  return <AdmissionsPanel key={session.user.id} userId={session.user.id} />;
}

function AdmissionsPanel({ userId }: { userId: string }) {
  const queryClient=useQueryClient();
  const key=['admissions',userId] as const;
  const query=useQuery({queryKey:key,queryFn:fetchAdmissions,retry:false});
  const [email,setEmail]=useState('');
  const [confirm,setConfirm]=useState<string|null>(null);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const mutation=useMutation({mutationFn:(input:Parameters<typeof changeAdmission>[0])=>changeAdmission(input),onSuccess:(rows,input)=>{
    queryClient.setQueryData(key,rows);
    setError('');setConfirm(null);
    setMessage(input.action==='grant'?'Access approved. The user can now sign in.':'Access revoked. Their workspace remains intact.');
    if(input.action==='grant')setEmail('');
  },onError:()=>{setMessage('');setError('Unable to update access. Your changes were not confirmed. Try again or refresh the list.');}});
  function approve(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setMessage('');setError('');
    const parsed=admissionEmailSchema.safeParse(email);
    if(!parsed.success){setError('Enter a complete Google account email.');return;}
    mutation.mutate({action:'grant',email:parsed.data});
  }
  const rows=query.data;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Access admissions" description="Approve Google accounts for independent, private workspaces." actions={<Button asChild variant="outline"><Link to="/settings">Settings</Link></Button>} />
      <div className="rounded-xl border border-primary-border bg-primary-subtle p-4 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 shrink-0 text-primary-text" aria-hidden="true" />
        <p className="text-sm text-text-secondary">Admissions grant sign-in only. They do not give you or another user access to anyone else's projects or files. No invitation email is sent.</p>
      </div>
      <form onSubmit={approve} className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <h2 className="font-semibold text-text-primary">Approve an account</h2>
        <label className="block text-sm font-medium text-text-secondary" htmlFor="admission-email">Google account email</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="admission-email" type="email" required maxLength={320} autoComplete="off" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.test" className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          <Button type="submit" disabled={mutation.isPending} className="gap-2 shrink-0"><UserPlus className="h-4 w-4" aria-hidden="true" />Approve access</Button>
        </div>
        {message && <p role="status" className="text-sm text-text-primary">{message}</p>}
        {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      </form>
      <section className="space-y-2" aria-labelledby="admission-list-heading">
        <h2 id="admission-list-heading" className="font-semibold text-text-primary">Approved and revoked accounts</h2>
        {query.isPending ? <p role="status" className="text-sm text-text-muted">Checking access list…</p> : query.isError ? <div role="alert" className="rounded-xl border border-border p-4 text-sm text-text-secondary">Could not load account admissions. <Button variant="outline" onClick={()=>void query.refetch()}>Retry</Button></div> : !rows?.length ? <p className="rounded-xl border border-border bg-surface p-4 text-sm text-text-secondary">No accounts approved yet. Add one above when someone needs access.</p> : (
          <ul className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border bg-surface">
            {rows.map(row=><li key={row.email} className="p-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><p className="break-all text-sm font-medium text-text-primary">{row.email}</p><p className="text-xs text-text-muted">{row.revoked_at?'Revoked':'Approved'}</p></div>
                {row.revoked_at ? <Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate({action:'grant',email:row.email})}>Restore access</Button> : <Button variant="outline" disabled={mutation.isPending} onClick={()=>{setConfirm(row.email);setMessage('');setError('');}}>Revoke access</Button>}
              </div>
              {confirm===row.email && <div className="rounded-lg border border-status-danger/25 p-3 space-y-2">
                <p className="text-sm text-text-secondary">Revoke access for {row.email}? Their sessions will end. Workspace data is not deleted.</p>
                <div className="flex flex-wrap gap-2"><Button variant="danger" disabled={mutation.isPending} onClick={()=>mutation.mutate({action:'revoke',email:row.email})}>Confirm revoke</Button><Button variant="outline" disabled={mutation.isPending} onClick={()=>setConfirm(null)}>Cancel</Button></div>
              </div>}
            </li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
