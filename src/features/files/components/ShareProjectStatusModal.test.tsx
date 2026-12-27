import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ShareProjectStatusModal } from '@/features/files/components/ShareProjectStatusModal';

const state=vi.hoisted(()=>({generate:vi.fn(),revoke:vi.fn(),links:[] as Array<unknown>}));
vi.mock('../hooks/use-file-mutations',()=>({
  useGenerateProjectStatusShareLink:()=>({mutateAsync:state.generate,isPending:false}),
  useRevokeProjectShareLink:()=>({mutateAsync:state.revoke,isPending:false}),
}));
vi.mock('../hooks/use-files',()=>({
  useProjectShareLinks:()=>({data:state.links,isLoading:false,isError:false}),
  useProjectFileReferences:()=>({data:[{id:'file-1',provider:'google_drive',display_name:'Raw photos',url_or_path:'https://example.test/photos',is_client_visible:true},{id:'file-2',provider:'external_url',display_name:'Private notes',url_or_path:'https://example.test/private',is_client_visible:false}],isLoading:false,isError:false}),
}));
vi.mock('@/features/project-workflow',()=>({useProjectStages:()=>({data:[{id:'stage-1',label:'Editing'}],isLoading:false,isError:false})}));
vi.mock('@/features/sessions',()=>({useProjectSessions:()=>({data:[],isLoading:false,isError:false})}));
vi.mock('@/features/deliverables',()=>({useProjectDeliverables:()=>({data:[],isLoading:false,isError:false})}));

describe('Selected project item sharing',()=>{
  beforeEach(()=>{state.generate.mockReset();state.revoke.mockReset();state.links=[];});
  function renderModal() {
    return render(<QueryClientProvider client={new QueryClient()}><ShareProjectStatusModal isOpen onClose={vi.fn()} workspaceId="workspace" projectId="project"/></QueryClientProvider>);
  }
  it('does not create a capability when opened and shares only explicit items with selected expiry',async()=>{
    state.generate.mockResolvedValue({link_id:'link-1',raw_token:'opaque-token',is_existing:false,expires_at:'2027-01-01T00:00:00Z'});
    renderModal();
    expect(state.generate).not.toHaveBeenCalled();
    expect(screen.queryByText('Private notes')).not.toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Create share link'})).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Raw photos'));
    fireEvent.change(screen.getByLabelText('Link expiry'),{target:{value:'1'}});
    fireEvent.click(screen.getByRole('button',{name:'Create share link'}));
    await waitFor(()=>expect(state.generate).toHaveBeenCalledWith({projectId:'project',items:[{kind:'file',id:'file-1'}],expiresInDays:1}));
    expect((await screen.findByTestId('status-share-url-input') as HTMLInputElement).value).toContain('/share/opaque-token');
  });
  it('selects only the current available section items and never includes hidden files',async()=>{
    state.generate.mockResolvedValue({link_id:'link-2',raw_token:'opaque-token',is_existing:false,expires_at:null});
    renderModal();
    fireEvent.click(screen.getByRole('button',{name:'Select all Files and folders'}));
    expect(screen.getByLabelText('Raw photos')).toBeChecked();
    expect(screen.getByLabelText('Editing')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button',{name:'Create share link'}));
    await waitFor(()=>expect(state.generate).toHaveBeenCalledWith({projectId:'project',items:[{kind:'file',id:'file-1'}],expiresInDays:7}));
  });
  it('lists an existing active link without fabricating a raw URL and supports explicit revocation',async()=>{
    state.links=[{link_id:'old-link',items:[{kind:'stage',id:'stage-1'}],created_at:'2026-12-25T10:00:00Z',expires_at:null}];
    state.revoke.mockResolvedValue(undefined);
    renderModal();
    expect(screen.queryByTestId('status-share-url-input')).not.toBeInTheDocument();
    expect(screen.getByText(/does not store the original link/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Revoke link'}));
    await waitFor(()=>expect(state.revoke).toHaveBeenCalledWith('old-link'));
  });
});
