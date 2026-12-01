import './boot.css';
import { Game } from './core/Game.ts';
import { TdGame } from './td/TdGame.ts';

export function boot(): void {
  document.body.classList.add('title-up');
  document.title = 'Zombie Truck Defense';
  const root = document.createElement('div');
  root.id = 'boot';
  root.innerHTML = `
    <div class="boot-card">
      <p class="boot-kicker">Hold the road</p>
      <h1>Zombie Truck Defense</h1>
      <p>Roll fighters. Fill the truck. Stop the zombies before they reach it.</p>
      <div class="boot-actions">
        <button type="button" data-play="td">Play</button>
        <button type="button" class="ghost" data-play="demolisher">The Demolisher</button>
      </div>
    </div>
  `;
  document.body.append(root);
  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-play]');
    if (!button || button.disabled) return;
    button.disabled = true;
    const choice = button.dataset.play;
    root.remove();
    if (choice === 'demolisher') {
      document.body.classList.remove('title-up');
      document.title = 'The Demolisher — The Wound';
      document.getElementById('loading')?.classList.remove('hidden');
      const game = new Game();
      void game.init();
      return;
    }
    document.body.classList.add('td-on');
    const defense = new TdGame(() => {
      window.location.reload();
    });
    defense.start();
  });
}
