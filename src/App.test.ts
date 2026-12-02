import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import App from './App.svelte';

describe('App', () => {
  it('renders the four layout areas', () => {
    render(App);
    expect(screen.getByRole('banner', { name: 'Toolbar' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Sidebar' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Note list' })).toBeInTheDocument();
    expect(screen.getByRole('main', { name: 'Editor' })).toBeInTheDocument();
  });
});
