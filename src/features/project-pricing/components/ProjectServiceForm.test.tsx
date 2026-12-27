import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProjectServiceForm } from './ProjectServiceForm';

describe('project service amount preview', () => {
  it('calculates a numeric discount and submits the same amount', async () => {
    const submit = vi.fn();
    render(<ProjectServiceForm prefill={{ label: 'Fixture service', unit_price: 1000 }} onSubmit={submit} onCancel={() => undefined} />);
    fireEvent.change(screen.getByLabelText(/Quantity/), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/Adjustment amount/), { target: { value: '-200' } });
    expect(screen.getByTestId('ps-form-net-total-preview')).toHaveTextContent('Rp 1.800');
    fireEvent.submit(screen.getByTestId('ps-form-net-total-preview').closest('form')!);
    await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({ quantity: 2, unit_price: 1000, adjustment_amount: -200 }), expect.anything()));
  });
});
