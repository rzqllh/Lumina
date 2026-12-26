import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useRouteMotion, useListMotion } from '@/lib/workspace-motion';

const rect = (top = 50, left = 20) => ({
  top,
  left,
  bottom: top + 100,
  right: left + 200,
  width: 200,
  height: 100,
  x: left,
  y: top,
  toJSON: () => ({}),
});

function Route({ path }: { path: string }) {
  const ref = useRouteMotion(path);
  return <main ref={ref} />;
}

function List({ ids }: { ids: string[] }) {
  const ref = useListMotion(ids);
  return (
    <div ref={ref}>
      {ids.map((id) => (
        <div key={id} data-motion-key={id}>
          {id}
        </div>
      ))}
    </div>
  );
}

describe('workspace motion', () => {
  afterEach(() => vi.restoreAllMocks());
  function mockMotion(reduced = false) {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: reduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList);
    const cancel = vi.fn();
    const animation = vi.fn(() => ({ cancel, playState: 'running' }) as unknown as Animation);
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value: animation,
    });
    return { animation, cancel };
  }
  it('leaves first route still, animates pathname changes and cancels on interruption', () => {
    const { animation, cancel } = mockMotion();
    const view = render(<Route path="/" />);
    expect(animation).not.toHaveBeenCalled();
    view.rerender(<Route path="/projects" />);
    expect(animation).toHaveBeenCalledTimes(1);
    view.rerender(<Route path="/projects" />);
    expect(animation).toHaveBeenCalledTimes(1);
    view.rerender(<Route path="/clients" />);
    expect(animation).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalled();
  });
  it('never animates when reduced motion is requested', () => {
    const { animation } = mockMotion(true);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect());
    const route = render(<Route path="/" />);
    route.rerender(<Route path="/projects" />);
    const list = render(<List ids={['a']} />);
    list.rerender(<List ids={['a', 'b']} />);
    expect(animation).not.toHaveBeenCalled();
  });
  it('only animates newly visible list items on an actual list change', () => {
    const { animation } = mockMotion();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      return this.dataset.motionKey === 'offscreen' ? rect(2000) : rect();
    });
    const view = render(<List ids={['a']} />);
    expect(animation).not.toHaveBeenCalled();
    view.rerender(<List ids={['a', 'b', 'offscreen']} />);
    expect(animation).toHaveBeenCalledTimes(1);
    view.rerender(<List ids={['a', 'b', 'offscreen']} />);
    expect(animation).toHaveBeenCalledTimes(1);
  });
});
