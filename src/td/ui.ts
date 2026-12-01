import { TD } from '../core/Constants.ts';
import { CATALOG, MUTATION_LABEL, paintHex, type Look, type Mutation } from './catalog.ts';
import { EMOTES, isEmote, type EmoteId, type TdCommand } from './input.ts';
import { isWeaponId, type WeaponId } from './weapons.ts';
import { MAPS, MAP_ORDER, plannedWaves, type MapId } from './maps.ts';

export function money(value: number): string {
  return `$${Math.max(0, Math.floor(value)).toLocaleString('en-US')}`;
}

export interface TrayCard {
  uid: string;
  name: string;
  role: string;
  cost: number;
  mutation: Mutation;
  look: Look;
  affordable: boolean;
}

export interface HudModel {
  screen: 'yard' | 'truck' | 'codex' | 'reveal' | 'match' | 'result' | 'armory';
  weaponName: string;
  shop: ShopRow[];
  shopStamp: string;
  upgrade: { name: string; level: number; cost: number; maxed: boolean } | null;
  bank: number;
  pityGold: number;
  pityGalaxy: number;
  players: number;
  mode: MapId;
  bestEndless: number;
  prompt: string;
  fade: number;
  paused: boolean;
  codexPage: number;
  ownedStamp: string;
  ranks: Uint8Array;
  reveal: {
    name: string;
    role: string;
    mutation: Mutation;
    cost: number;
    power: string;
    look: Look;
  } | null;
  tray: TrayCard[];
  trayStamp: string;
  selectedUid: string | null;
  match: {
    cash: number;
    waveLabel: string;
    status: string;
    sendLabel: string;
    canSend: boolean;
    boss: { name: string; hp: number; max: number } | null;
  } | null;
  result: { title: string; detail: string } | null;
}

const PAGE = 20;

export interface ShopRow {
  id: WeaponId;
  name: string;
  blurb: string;
  owned: boolean;
  level: number;
  cost: number;
  equipped: boolean;
  maxed: boolean;
}

export class TdHud {
  readonly root: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly promptEl: HTMLElement;
  private readonly fadeEl: HTMLElement;
  private readonly goldFill: HTMLElement;
  private readonly galaxyFill: HTMLElement;
  private readonly bankEl: HTMLElement;
  private readonly matchBankEl: HTMLElement;
  private readonly waveEl: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly cashEl: HTMLElement;
  private readonly sendBtn: HTMLButtonElement;
  private readonly trayEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly pageEl: HTMLElement;
  private readonly revealEl: HTMLElement;
  private readonly resultEl: HTMLElement;
  private readonly resultTitle: HTMLElement;
  private readonly resultDetail: HTMLElement;
  private readonly bossEl: HTMLElement;
  private readonly bossNameEl: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bubbleEl: HTMLElement;
  private toastUntil = 0;
  private codexKey = '';
  private trayKey = '';
  private shopKey = '';
  private readonly shopEl: HTMLElement;
  private readonly heldEl: HTMLElement;
  private readonly upgradeBtn: HTMLButtonElement;

  constructor(private readonly push: (command: TdCommand) => void) {
    this.root = document.createElement('div');
    this.root.className = 'td-root';
    this.root.innerHTML = `
      <section class="td-yard" data-screen="yard">
        <div class="td-top">
          <div class="td-panel">
            <p class="td-kicker">Your money</p>
            <p class="td-money" data-ref="bank">$0</p>
            <div class="td-luck">
              <span>Gold</span><div class="td-luck-track"><i data-ref="gold"></i></div>
              <span>Galaxy</span><div class="td-luck-track galaxy"><i data-ref="galaxy"></i></div>
            </div>
          </div>
          <div class="td-actions">
            <button type="button" data-act="roll">Roll · $100</button>
            <button type="button" data-act="armory">Weapons</button>
            <button type="button" data-act="truck">Get in the truck</button>
            <button type="button" class="ghost" data-act="codex">All 2,000</button>
            <button type="button" class="ghost" data-act="exit">Exit</button>
          </div>
        </div>
      </section>
      <section class="td-panel td-truck" data-screen="truck" hidden>
        <p class="td-kicker">Inside the truck</p>
        <h2>How many players?</h2>
        <p>They hop in the back. More players means tougher zombies and more match money.</p>
        <div class="td-players" data-ref="players"></div>
        <p class="td-kicker">Where to?</p>
        <div class="td-modes" data-ref="modes"></div>
        <div class="row">
          <button type="button" class="ghost" data-act="yard">Back</button>
          <button type="button" class="go" data-act="depart">Hop in</button>
        </div>
      </section>
      <section class="td-panel td-armory" data-screen="armory" hidden>
        <p class="td-kicker">Weapon shop</p>
        <h2>Better weapons</h2>
        <p>Every buy makes the next one cost more. Roll cash, or buy a gun.</p>
        <button type="button" data-act="cash-roll">Roll cash · $80</button>
        <div class="td-shop" data-ref="shop"></div>
        <button type="button" class="ghost" data-act="yard">Back</button>
      </section>
      <section class="td-panel td-codex" data-screen="codex" hidden>
        <div class="td-codex-head">
          <div>
            <p class="td-kicker">Every fighter</p>
            <h2>2,000 looks</h2>
          </div>
          <button type="button" class="ghost" data-act="yard">Close</button>
        </div>
        <div class="td-grid" data-ref="grid"></div>
        <div class="td-codex-foot">
          <button type="button" data-act="page" data-dir="-1">Prev</button>
          <span data-ref="page"></span>
          <button type="button" data-act="page" data-dir="1">Next</button>
        </div>
      </section>
      <section class="td-panel td-reveal" data-screen="reveal" hidden>
        <div data-ref="reveal-fig"></div>
        <p class="td-kicker" data-ref="reveal-power"></p>
        <h2 data-ref="reveal-name"></h2>
        <p data-ref="reveal-role"></p>
        <button type="button" class="go" data-act="close-reveal">Nice</button>
      </section>
      <section class="td-match" data-screen="match" hidden>
        <div class="td-boss" data-ref="boss" hidden>
          <p data-ref="boss-name">Boss</p>
          <div class="td-boss-track"><i data-ref="boss-fill"></i></div>
        </div>
        <div class="td-top">
          <div class="td-panel">
            <p class="td-kicker">You</p>
            <p class="td-stat">You can't die</p>
            <p class="td-stat" data-ref="held">Sword</p>
            <p class="td-stat" data-ref="wave"></p>
            <p class="td-stat" data-ref="status"></p>
          </div>
          <div class="td-panel">
            <p class="td-kicker">Match money</p>
            <p class="td-money" data-ref="cash">$0</p>
            <p class="td-stat">Bank <b data-ref="match-bank">$0</b></p>
          </div>
          <div class="td-fight">
            <button type="button" class="ghost" data-act="upgrade" data-ref="upgrade" hidden>Upgrade</button>
            <button type="button" class="td-slash" data-act="slash">Slash</button>
            <button type="button" class="go td-send" data-act="send" data-ref="send">Send wave</button>
          </div>
        </div>
        <div class="td-bottom">
          <div class="td-tray" data-ref="tray"></div>
        </div>
      </section>
      <section class="td-panel td-pause" data-screen="pause" hidden>
        <h2>Paused</h2>
        <div class="row">
          <button type="button" class="go" data-act="resume">Resume</button>
          <button type="button" class="danger" data-act="give-up">Give up</button>
        </div>
      </section>
      <section class="td-panel td-result" data-screen="result" hidden>
        <h2 data-ref="result-title"></h2>
        <p data-ref="result-detail"></p>
        <div class="row">
          <button type="button" class="go" data-act="again">Same run</button>
          <button type="button" class="ghost" data-act="yard">The yard</button>
        </div>
      </section>
      <div class="td-bubble" data-ref="bubble" hidden></div>
      <div class="td-prompt" data-ref="prompt" hidden></div>
      <div class="td-toast" data-ref="toast" hidden></div>
      <div class="td-fade" data-ref="fade"></div>
    `;
    const players = this.ref('players');
    for (let count = 1; count <= TD.MAX_PLAYERS; count += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.act = 'players';
      button.dataset.count = String(count);
      button.textContent = String(count);
      players.append(button);
    }
    const modes = this.ref('modes');
    for (const id of MAP_ORDER) {
      const map = MAPS[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.act = 'mode';
      button.dataset.mode = id;
      const waves = plannedWaves(id);
      const small = document.createElement('small');
      small.textContent = waves ? `${map.difficulty} · ${waves} waves · ${map.blurb}` : `${map.difficulty} · ${map.blurb}`;
      button.append(document.createTextNode(map.name), small);
      modes.append(button);
    }
    this.bankEl = this.ref('bank');
    this.goldFill = this.ref('gold');
    this.galaxyFill = this.ref('galaxy');
    this.promptEl = this.ref('prompt');
    this.fadeEl = this.ref('fade');
    this.toastEl = this.ref('toast');
    this.waveEl = this.ref('wave');
    this.statusEl = this.ref('status');
    this.cashEl = this.ref('cash');
    this.matchBankEl = this.ref('match-bank');
    this.sendBtn = this.ref('send') as HTMLButtonElement;
    this.trayEl = this.ref('tray');
    this.gridEl = this.ref('grid');
    this.pageEl = this.ref('page');
    this.revealEl = this.root.querySelector('[data-screen="reveal"]') as HTMLElement;
    this.resultEl = this.root.querySelector('[data-screen="result"]') as HTMLElement;
    this.resultTitle = this.ref('result-title');
    this.resultDetail = this.ref('result-detail');
    this.shopEl = this.ref('shop');
    this.heldEl = this.ref('held');
    this.upgradeBtn = this.ref('upgrade') as HTMLButtonElement;
    this.bossEl = this.ref('boss');
    this.bossNameEl = this.ref('boss-name');
    this.bossFill = this.ref('boss-fill');
    this.bubbleEl = this.ref('bubble');
    const yardActions = this.root.querySelector('.td-actions');
    const matchBottom = this.root.querySelector('.td-bottom');
    if (yardActions) this.emoteRow(yardActions);
    if (matchBottom) this.emoteRow(matchBottom);
    this.root.addEventListener('click', this.onClick);
  }

  placeBubble(text: string | null, x: number, y: number): void {
    if (!text) {
      this.bubbleEl.hidden = true;
      return;
    }
    this.bubbleEl.hidden = false;
    this.bubbleEl.textContent = text;
    this.bubbleEl.style.left = `${x}px`;
    this.bubbleEl.style.top = `${y}px`;
  }

  private emoteRow(parent: Element): void {
    const row = document.createElement('div');
    row.className = 'td-emotes';
    for (const id of EMOTES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ghost';
      button.dataset.act = 'emote';
      button.dataset.emote = id;
      button.textContent = EMOTE_LABEL[id];
      row.append(button);
    }
    parent.append(row);
  }

  destroy(): void {
    this.root.removeEventListener('click', this.onClick);
    this.root.remove();
  }

  toast(text: string): void {
    this.toastEl.hidden = false;
    this.toastEl.textContent = text;
    this.toastUntil = performance.now() + 1600;
  }

  sync(model: HudModel): void {
    const yard = model.screen === 'yard' || model.screen === 'reveal' || model.screen === 'codex';
    this.screen('yard', yard);
    this.screen('truck', model.screen === 'truck');
    this.screen('armory', model.screen === 'armory');
    this.screen('codex', model.screen === 'codex');
    this.screen('reveal', model.screen === 'reveal');
    this.screen('match', model.screen === 'match' || model.screen === 'result');
    this.screen('pause', model.paused && model.screen === 'match');
    this.screen('result', model.screen === 'result');
    this.bankEl.textContent = money(model.bank);
    this.goldFill.style.width = `${Math.min(100, (model.pityGold / TD.PITY_GOLD) * 100)}%`;
    this.galaxyFill.style.width = `${Math.min(100, (model.pityGalaxy / TD.PITY_GALAXY) * 100)}%`;
    this.promptEl.hidden = model.prompt.length === 0 || model.screen !== 'yard';
    this.promptEl.textContent = model.prompt;
    this.fadeEl.style.opacity = String(Math.min(1, Math.max(0, model.fade)));
    if (performance.now() > this.toastUntil) this.toastEl.hidden = true;
    this.markPressed('[data-act="players"]', 'count', String(model.players));
    this.markPressed('[data-act="mode"]', 'mode', model.mode);
    const endless = this.root.querySelector<HTMLButtonElement>('[data-mode="endless"] small');
    if (endless && model.bestEndless > 0) {
      endless.textContent = `${MAPS.endless.difficulty} · Best wave ${model.bestEndless} · ${MAPS.endless.blurb}`;
    }
    if (model.screen === 'codex') this.paintCodex(model);
    if (model.screen === 'armory') this.paintShop(model);
    if (model.reveal && model.screen === 'reveal') this.paintReveal(model);
    if (model.match && (model.screen === 'match' || model.screen === 'result')) this.paintMatch(model);
    if (model.result && model.screen === 'result') {
      this.resultTitle.textContent = model.result.title;
      this.resultDetail.textContent = model.result.detail;
    }
  }

  private paintShop(model: HudModel): void {
    if (this.shopKey === model.shopStamp) return;
    this.shopKey = model.shopStamp;
    const frag = document.createDocumentFragment();
    for (const row of model.shop) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = row.equipped ? 'is-on' : 'ghost';
      const name = document.createElement('strong');
      name.textContent = row.owned ? `${row.name} · Lv ${row.level}` : row.name;
      const meta = document.createElement('small');
      if (!row.owned) meta.textContent = `${row.blurb} · ${money(row.cost)}`;
      else if (row.maxed) meta.textContent = `${row.blurb} · Maxed`;
      else meta.textContent = `${row.blurb} · Upgrade ${money(row.cost)}`;
      button.append(name, meta);
      if (!row.owned || !row.maxed) {
        button.dataset.act = 'buy';
        button.dataset.weapon = row.id;
      } else {
        button.dataset.act = 'equip';
        button.dataset.weapon = row.id;
      }
      if (row.owned && !row.equipped) {
        const equip = document.createElement('button');
        equip.type = 'button';
        equip.className = 'ghost';
        equip.dataset.act = 'equip';
        equip.dataset.weapon = row.id;
        equip.textContent = 'Equip';
        frag.append(button, equip);
        continue;
      }
      frag.append(button);
    }
    this.shopEl.replaceChildren(frag);
  }

  private paintReveal(model: HudModel): void {
    const reveal = model.reveal;
    if (!reveal) return;
    this.revealEl.classList.toggle('galaxy', reveal.mutation === 'galaxy');
    this.revealEl.classList.toggle('gold', reveal.mutation === 'gold');
    const slot = this.ref('reveal-fig');
    slot.replaceChildren(mini(reveal.look, reveal.mutation));
    this.ref('reveal-power').textContent = reveal.power;
    this.ref('reveal-name').textContent = reveal.name;
    this.ref('reveal-role').textContent = `${reveal.role} · place for ${money(reveal.cost)}`;
  }

  private paintMatch(model: HudModel): void {
    const match = model.match;
    if (!match) return;
    const boss = match.boss;
    this.bossEl.hidden = !boss;
    if (boss) {
      this.bossNameEl.textContent = boss.name;
      const ratio = boss.max > 0 ? boss.hp / boss.max : 0;
      this.bossFill.style.transform = `scaleX(${Math.max(0.04, ratio)})`;
    }
    this.heldEl.textContent = model.weaponName;
    const upgrade = model.upgrade;
    this.upgradeBtn.hidden = !upgrade;
    if (upgrade) this.upgradeBtn.textContent = upgrade.maxed ? `${upgrade.name} is max` : `Upgrade ${upgrade.name} · ${money(upgrade.cost)}`;
    this.upgradeBtn.disabled = !upgrade || upgrade.maxed;
    this.waveEl.textContent = match.waveLabel;
    this.statusEl.textContent = match.status;
    this.cashEl.textContent = money(match.cash);
    this.matchBankEl.textContent = money(model.bank);
    this.sendBtn.textContent = match.sendLabel;
    this.sendBtn.disabled = !match.canSend;
    if (this.trayKey !== model.trayStamp) {
      this.trayKey = model.trayStamp;
      this.fillTray(model.tray);
    }
    this.markTray(model);
  }

  private fillTray(tray: TrayCard[]): void {
    const frag = document.createDocumentFragment();
    for (const card of tray) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `td-card${card.mutation === 'galaxy' ? ' galaxy' : ''}${card.affordable ? '' : ' poor'}`;
      button.dataset.act = 'select';
      button.dataset.uid = card.uid;
      const tag = document.createElement('span');
      tag.className = 'mut';
      tag.textContent = MUTATION_LABEL[card.mutation];
      const name = document.createElement('strong');
      name.textContent = card.name;
      const meta = document.createElement('small');
      meta.textContent = `${card.role} · ${money(card.cost)}`;
      button.append(mini(card.look, card.mutation), tag, name, meta);
      frag.append(button);
    }
    this.trayEl.replaceChildren(frag);
  }

  private markTray(model: HudModel): void {
    const byUid = new Map(model.tray.map((card) => [card.uid, card]));
    for (const button of this.trayEl.querySelectorAll<HTMLButtonElement>('.td-card')) {
      const card = byUid.get(button.dataset.uid ?? '');
      button.classList.toggle('is-on', button.dataset.uid === model.selectedUid);
      button.classList.toggle('poor', card ? !card.affordable : false);
    }
  }

  private paintCodex(model: HudModel): void {
    const key = `${model.codexPage}|${model.ownedStamp}`;
    const pages = Math.ceil(TD.UNIT_COUNT / PAGE);
    this.pageEl.textContent = `Page ${model.codexPage + 1} / ${pages}`;
    if (key === this.codexKey) return;
    this.codexKey = key;
    const frag = document.createDocumentFragment();
    const start = model.codexPage * PAGE;
    for (let id = start; id < Math.min(TD.UNIT_COUNT, start + PAGE); id += 1) {
      const unit = CATALOG[id];
      if (!unit) continue;
      const rank = model.ranks[id] ?? 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `td-codex-card${rank > 0 ? ' owned' : ''} rank-${rank}`;
      button.dataset.act = 'preview';
      button.dataset.id = String(id);
      const mutation: Mutation = rank === 3 ? 'galaxy' : rank === 2 ? 'gold' : 'normal';
      const name = document.createElement('strong');
      name.textContent = unit.name;
      const meta = document.createElement('small');
      meta.textContent = rank > 0 ? `${unit.roleLabel} · ${MUTATION_LABEL[mutation]}` : `${unit.roleLabel} · not rolled`;
      button.append(mini(unit.look, mutation), name, meta);
      frag.append(button);
    }
    this.gridEl.replaceChildren(frag);
  }

  private markPressed(selector: string, key: string, value: string): void {
    for (const button of this.root.querySelectorAll<HTMLButtonElement>(selector)) {
      button.classList.toggle('is-on', button.dataset[key] === value);
    }
  }

  private screen(name: string, on: boolean): void {
    const node = this.root.querySelector<HTMLElement>(`[data-screen="${name}"]`);
    if (node) node.hidden = !on;
  }

  private ref(name: string): HTMLElement {
    const node = this.root.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    if (!node) throw new Error(`Missing hud ${name}`);
    return node;
  }

  private onClick = (event: MouseEvent): void => {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-act]');
    if (!target) return;
    const act = target.dataset.act;
    if (act === 'roll') this.push({ type: 'roll' });
    else if (act === 'armory') this.push({ type: 'armory' });
    else if (act === 'cash-roll') this.push({ type: 'cash-roll' });
    else if (act === 'upgrade') this.push({ type: 'upgrade' });
    else if ((act === 'buy' || act === 'equip') && isWeaponId(target.dataset.weapon)) {
      this.push({ type: act, id: target.dataset.weapon });
    }
    else if (act === 'truck') this.push({ type: 'truck' });
    else if (act === 'codex') this.push({ type: 'codex' });
    else if (act === 'exit') this.push({ type: 'exit' });
    else if (act === 'yard') this.push({ type: 'yard' });
    else if (act === 'depart') this.push({ type: 'depart' });
    else if (act === 'send') this.push({ type: 'send' });
    else if (act === 'slash') this.push({ type: 'slash' });
    else if (act === 'emote' && isEmote(target.dataset.emote)) this.push({ type: 'emote', id: target.dataset.emote });
    else if (act === 'resume') this.push({ type: 'resume' });
    else if (act === 'give-up') this.push({ type: 'give-up' });
    else if (act === 'again') this.push({ type: 'again' });
    else if (act === 'close-reveal') this.push({ type: 'close-reveal' });
    else if (act === 'players') this.push({ type: 'players', count: Number(target.dataset.count) });
    else if (act === 'mode' && isMode(target.dataset.mode)) this.push({ type: 'mode', mode: target.dataset.mode });
    else if (act === 'select' && target.dataset.uid) this.push({ type: 'select', uid: target.dataset.uid });
    else if (act === 'preview') this.push({ type: 'preview', id: Number(target.dataset.id) });
    else if (act === 'page') this.push({ type: 'codex-page', page: Number(target.dataset.dir) });
  };
}

const EMOTE_LABEL: Record<EmoteId, string> = {
  wave: 'Wave',
  dance: 'Dance',
  laugh: 'Laugh',
  flex: 'Flex',
  cheer: 'Cheer',
};

function isMode(value: string | undefined): value is MapId {
  return value === 'easy' || value === 'medium' || value === 'hard' || value === 'nightmare' || value === 'endless';
}

function mini(look: Look, mutation: Mutation): HTMLElement {
  const fig = document.createElement('div');
  fig.className = 'td-mini';
  fig.dataset.body = String(look.body);
  fig.dataset.head = String(look.head);
  fig.dataset.hat = String(look.hat);
  const hat = document.createElement('i');
  hat.className = 'hat';
  hat.style.background = mutation === 'galaxy' ? '#b9a6ff' : paintHex(look.accent);
  const head = document.createElement('i');
  head.className = 'head';
  if (mutation !== 'normal') head.style.background = mutation === 'gold' ? '#ffd76a' : '#6c4ccf';
  const body = document.createElement('i');
  body.className = 'body';
  body.style.background = mutation === 'gold' ? '#ffd76a' : mutation === 'galaxy' ? '#3a2a78' : paintHex(look.primary);
  const legs = document.createElement('i');
  legs.className = 'legs';
  fig.append(hat, head, body, legs);
  return fig;
}
