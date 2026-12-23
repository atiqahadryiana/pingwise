import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HomePage from './page';

describe('HomePage', () => {
  it('renders the Pingwise workspace heading', () => {
    const html = renderToStaticMarkup(<HomePage />);
    expect(html).toContain('Pingwise');
    expect(html).toContain('Endpoints');
  });
});
