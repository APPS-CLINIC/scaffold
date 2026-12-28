import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as icons from '@/icons';

const entries = Object.entries(icons);

describe('icons', () => {
  it.each(entries)('%s scales and takes the colour of the text', (_name, Icon) => {
    const { container } = render(<Icon className="h-5 w-5 text-accent" />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveClass('h-5', 'w-5', 'text-accent');
    expect(svg).toHaveAttribute('viewBox');
    expect(svg).toHaveAttribute('data-icon');
    expect(container.querySelector('[style*="fill"], [style*="stroke"], style')).toBeNull();

    const colours = [...container.querySelectorAll('[fill], [stroke]')].flatMap((element) => [
      element.getAttribute('fill'),
      element.getAttribute('stroke'),
    ]);
    expect(colours).toContain('currentColor');
    for (const colour of colours.filter((value) => value !== null)) {
      expect(colour).toMatch(/^(currentColor|none|white|#fff(fff)?|url\(.+\))$/i);
    }
  });

  it('is decorative until it gets a name', () => {
    const { rerender, container } = render(<icons.Home />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    rerender(<icons.Home aria-label="Start" />);
    expect(screen.getByRole('img', { name: 'Start' })).toBeInTheDocument();
  });

  it('draws every icon from its own file', () => {
    const files = entries.map(([, Icon]) => {
      const { container } = render(<Icon />);
      return container.querySelector('svg')?.getAttribute('data-icon');
    });
    expect(new Set(files).size).toBe(entries.length);
  });
});
