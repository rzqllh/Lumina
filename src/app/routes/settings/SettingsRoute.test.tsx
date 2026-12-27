import { describe, it, expect, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { SettingsRoute } from './SettingsRoute';
const actor=vi.hoisted(()=>({isDevAdmin:false}));
vi.mock('@/lib/auth',()=>({useAuth:()=>({session:{isDevAdmin:actor.isDevAdmin}})}));
describe('developer admission settings navigation',()=>{
  it('shows the admissions entry only for the developer role',()=>{
    actor.isDevAdmin=false;
    render(<MemoryRouter><SettingsRoute/></MemoryRouter>);
    expect(screen.queryByRole('link',{name:/access admissions/i})).not.toBeInTheDocument();
    cleanup();actor.isDevAdmin=true;
    render(<MemoryRouter><SettingsRoute/></MemoryRouter>);
    expect(screen.getByRole('link',{name:/access admissions/i})).toHaveAttribute('href','/settings/access');
  });
});
