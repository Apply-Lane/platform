import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';
import { areaForPath, areas } from './areas';

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

function renderShell(options: { path?: string; collapsed?: boolean } = {}) {
  pathname = options.path ?? '/';
  document.documentElement.setAttribute('data-theme', 'dark');
  return render(
    <AppShell
      initialLayout={options.collapsed ? 'rail' : 'expanded'}
      initialTheme="dark"
      llmStatus={<span>Claude Prueba Grande</span>}
    >
      <p>Contenido</p>
    </AppShell>,
  );
}

beforeEach(() => {
  document.documentElement.removeAttribute('data-theme');
  document.cookie = 'theme=; max-age=0; path=/';
  document.cookie = 'sidebar=; max-age=0; path=/';
});
afterEach(cleanup);

describe('Secciones', () => {
  it('son las seis de la navegación, en orden', () => {
    expect(areas.map((s) => s.label)).toEqual([
      'Inicio',
      'CVs base',
      'Ofertas',
      'Postulaciones',
      'Versiones',
      'Cuenta',
    ]);
  });

  it('cada ruta encuentra su sección, también las rutas internas', () => {
    expect(areaForPath('/').label).toBe('Inicio');
    expect(areaForPath('/applications').label).toBe('Postulaciones');
    expect(areaForPath('/base-cvs/123').label).toBe('CVs base');
  });
});

describe('Sidebar', () => {
  it('lleva a las seis secciones y marca la actual', () => {
    renderShell({ path: '/job-postings' });
    const nav = screen.getByRole('navigation', { name: 'Principal' });

    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(areas.map((s) => s.href));
    expect(within(nav).getByRole('link', { name: 'Ofertas' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
  });

  it('se colapsa a rail y se expande con el botón de la topbar, y recuerda la elección', async () => {
    const user = userEvent.setup();
    renderShell();
    const toggle = screen.getByRole('button', { name: 'Colapsar navegación' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggle);

    expect(screen.getByRole('button', { name: 'Expandir navegación' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('navigation', { name: 'Principal' })).toHaveAttribute('data-layout', 'rail');
    expect(document.cookie).toContain('sidebar=rail');

    await user.click(screen.getByRole('button', { name: 'Expandir navegación' }));

    expect(screen.getByRole('navigation', { name: 'Principal' })).toHaveAttribute('data-layout', 'expanded');
    expect(document.cookie).toContain('sidebar=expanded');
  });

  it('cada enlace tiene un solo nombre: el tooltip del rail no se lee dos veces', () => {
    renderShell({ collapsed: true });
    const link = screen.getByRole('link', { name: 'Postulaciones' });

    expect(link.querySelector('[data-tooltip]')).toHaveTextContent('Postulaciones');
    expect(link.querySelector('[data-tooltip]')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('Sidebar en una pantalla angosta', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('arranca cerrada, se abre encima del contenido y no cambia la elección guardada', async () => {
    const user = userEvent.setup();
    renderShell({ path: '/job-postings' });
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(nav).toHaveAttribute('data-layout', 'rail');

    await user.click(screen.getByRole('button', { name: 'Expandir navegación' }));

    expect(nav).toHaveAttribute('data-layout', 'expanded');
    expect(within(nav).getByRole('link', { name: 'Ofertas' })).toHaveFocus();
    expect(document.cookie).not.toContain('sidebar=');
  });

  it('se cierra con Escape, tocando afuera o eligiendo una sección', async () => {
    const user = userEvent.setup();
    renderShell({ path: '/job-postings' });
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    const toggle = screen.getByRole('button', { name: 'Expandir navegación' });

    await user.click(toggle);
    await user.keyboard('{Escape}');
    expect(nav).toHaveAttribute('data-layout', 'rail');
    expect(toggle).toHaveFocus();

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Cerrar navegación' }));
    expect(nav).toHaveAttribute('data-layout', 'rail');

    await user.click(toggle);
    await user.click(within(nav).getByRole('link', { name: 'Ofertas' }));
    expect(nav).toHaveAttribute('data-layout', 'rail');
  });
});

describe('Topbar', () => {
  it('muestra la acción primaria de la sección', () => {
    renderShell({ path: '/applications' });

    expect(screen.getByRole('banner')).toHaveTextContent('Registrar postulación');
  });

  it('adentro de una oferta es secundaria: el botón primario es el de analizar', () => {
    const color = (path: string) => {
      cleanup();
      renderShell({ path });
      return screen.getByRole('link', { name: 'Nueva oferta' }).className;
    };

    expect(color('/job-postings')).toContain('bg-action-primary');
    for (const path of ['/job-postings/a1', '/job-postings/a1/analyses/b1']) {
      expect(color(path)).not.toContain('bg-action-primary');
    }
  });

  it('la acción de Ofertas lleva a la pantalla de carga, y ahí no se repite', () => {
    renderShell({ path: '/job-postings' });
    expect(screen.getByRole('link', { name: 'Nueva oferta' })).toHaveAttribute('href', '/job-postings/new');
    cleanup();

    renderShell({ path: '/job-postings/new' });
    expect(screen.getByRole('banner')).not.toHaveTextContent('Nueva oferta');
  });
});

describe('Botón de modo', () => {
  it('cambia de modo al instante desde la topbar y lo recuerda', async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(document.cookie).toContain('theme=light');
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeInTheDocument();
  });

  it('revela el modo nuevo con la onda que sale del botón, si el navegador puede', async () => {
    const user = userEvent.setup();
    const animate = vi.fn();
    const startViewTransition = vi.fn((update: () => void) => {
      update();
      return { ready: Promise.resolve(), finished: Promise.resolve() };
    });
    Object.assign(document, { startViewTransition });
    document.documentElement.animate = animate;
    renderShell();

    await user.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));
    await Promise.resolve();

    expect(startViewTransition).toHaveBeenCalledOnce();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    const [keyframes, options] = animate.mock.calls[0]!;
    expect(options).toMatchObject({ pseudoElement: '::view-transition-new(root)' });
    expect(keyframes.clipPath.length).toBeGreaterThan(10);
    Reflect.deleteProperty(document, 'startViewTransition');
  });

  it('con movimiento reducido cambia sin animación', async () => {
    const user = userEvent.setup();
    const startViewTransition = vi.fn();
    Object.assign(document, { startViewTransition });
    const matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('reduced-motion'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    renderShell();

    await user.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }));

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    Reflect.deleteProperty(document, 'startViewTransition');
    vi.unstubAllGlobals();
  });
});

describe('Estado del LLM', () => {
  it('se ve abajo en la sidebar y en el menú de cuenta, que lleva a su configuración', async () => {
    renderShell();
    expect(within(screen.getByRole('complementary')).getByText('Claude Prueba Grande')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Menú de cuenta' }));

    const menu = screen.getByRole('menu');
    expect(within(menu).getByText('Claude Prueba Grande')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Configurar LLM' })).toHaveAttribute('href', '/account/llm');
  });
});

describe('Menú de cuenta', () => {
  it('se abre desde el avatar y se cierra con Escape', async () => {
    const user = userEvent.setup();
    renderShell();
    const avatar = screen.getByRole('button', { name: 'Menú de cuenta' });

    await user.click(avatar);
    expect(avatar).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeVisible();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(avatar).toHaveFocus();
  });

  it('cambia a modo claro al instante y lo recuerda', async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole('button', { name: 'Menú de cuenta' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Modo claro' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(document.cookie).toContain('theme=light');

    await user.click(screen.getByRole('button', { name: 'Menú de cuenta' }));
    expect(screen.getByRole('menuitemradio', { name: 'Modo claro' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('menuitemradio', { name: 'Modo oscuro' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.cookie).toContain('theme=dark');
  });
});
