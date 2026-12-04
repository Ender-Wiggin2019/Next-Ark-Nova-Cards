import { act, render } from '@testing-library/react';
import mockRouter from 'next-router-mock';
import { UmamiAnalytics } from '../UmamiAnalytics';

it('tracks online visits once and never replays visits across a disconnect', async () => {
  const online = jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const track = jest.fn();
  const tracker = () => document.querySelector('script[data-website-id]');
  const navigate = async (url: string) => {
    window.history.pushState(null, '', url);
    await act(async () => {
      await mockRouter.push(url);
    });
  };
  const view = render(<UmamiAnalytics />);
  try {
    expect(tracker()).toBeNull();
    online.mockReturnValue(true);
    await navigate('/cards');
    expect(tracker()?.getAttribute('data-auto-track')).toBe('false');

    online.mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    await navigate('/maps');
    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    window.umami = { track };
    await act(async () => {
      tracker()?.dispatchEvent(new Event('load'));
    });
    expect(track).not.toHaveBeenCalled();

    await navigate('/quizzes');
    await navigate('/quizzes');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track.mock.calls[0][0]({ hostname: 'example.org' })).toMatchObject({
      hostname: 'example.org',
      url: '/quizzes',
      referrer: '',
    });
  } finally {
    view.unmount();
    tracker()?.remove();
    delete window.umami;
    online.mockRestore();
  }
});
