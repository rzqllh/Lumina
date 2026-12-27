import { describe,it,expect,vi,beforeEach } from 'vitest';
import { render,screen,fireEvent,waitFor } from '@testing-library/react';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { AccessAdmissionsRoute } from './AccessAdmissionsRoute';
import { fetchAdmissions,changeAdmission } from '@/features/admissions';
const actor=vi.hoisted(()=>({isDevAdmin:false}));
vi.mock('@/lib/auth',()=>({useAuth:()=>({session:{isDevAdmin:actor.isDevAdmin,user:{id:'fixture'}}})}));
vi.mock('@/features/admissions',async original=>({...await original<typeof import('@/features/admissions')>(),fetchAdmissions:vi.fn(),changeAdmission:vi.fn()}));
const row={email:'staff@example.invalid',granted_at:'2026-12-27T00:00:00.000Z',revoked_at:null};
function view(){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><MemoryRouter><AccessAdmissionsRoute/></MemoryRouter></QueryClientProvider>);}
beforeEach(()=>{vi.clearAllMocks();actor.isDevAdmin=false;});
describe('developer access admissions',()=>{
  it('does not fetch the admission list for a regular account',()=>{
    view();expect(screen.getByRole('heading',{name:'Access restricted'})).toBeInTheDocument();expect(fetchAdmissions).not.toHaveBeenCalled();
  });
  it('adds an approved email and requires confirmation before revoking',async()=>{
    actor.isDevAdmin=true;vi.mocked(fetchAdmissions).mockResolvedValue([]);vi.mocked(changeAdmission).mockResolvedValueOnce([row]).mockResolvedValueOnce([{...row,revoked_at:'2026-12-28T00:00:00.000Z'}]);
    view();expect(await screen.findByText(/No accounts approved yet/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Google account email'),{target:{value:'staff@example.invalid'}});fireEvent.click(screen.getByRole('button',{name:'Approve access'}));
    expect(await screen.findByText('staff@example.invalid')).toBeInTheDocument();expect(changeAdmission).toHaveBeenCalledWith({action:'grant',email:'staff@example.invalid'});
    fireEvent.click(screen.getByRole('button',{name:'Revoke access'}));expect(changeAdmission).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button',{name:'Cancel'}));expect(changeAdmission).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button',{name:'Revoke access'}));fireEvent.click(screen.getByRole('button',{name:'Confirm revoke'}));
    await waitFor(()=>expect(changeAdmission).toHaveBeenCalledWith({action:'revoke',email:'staff@example.invalid'}));
    expect(await screen.findByRole('button',{name:'Restore access'})).toBeInTheDocument();
  });
});
