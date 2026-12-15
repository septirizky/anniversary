import { useMemo, useState } from 'react';
import { CHARACTER_CATEGORIES, CharacterArt } from './characterArt.jsx';

// Visual character picker: a grid of picture cards with category tabs and search,
// replacing the long dropdown so guests can see each character before choosing.
export default function CharacterPicker({ characters, value, onChange, current }) {
  const [category, setCategory] = useState('ALL');
  const [query, setQuery] = useState('');

  // The guest's current character is taken (by them), so the available list omits it.
  const all = useMemo(() => (current && !characters.some((item) => item.id === current.id) ? [current, ...characters] : characters), [characters, current]);
  const counts = useMemo(() => Object.fromEntries(CHARACTER_CATEGORIES.map(([key]) => [key, key === 'ALL' ? all.length : all.filter((item) => item.category === key).length])), [all]);
  const visible = all.filter((item) => (category === 'ALL' || item.category === category)
    && (!query.trim() || item.name.toLowerCase().includes(query.trim().toLowerCase())));
  const selected = all.find((item) => item.id === value);

  return <div className="character-picker">
    <div className="character-picker-selected" aria-live="polite">
      {selected ? <><CharacterArt character={selected} className="is-large" /><div><p className="character-picker-label">Your character</p><p className="character-picker-name">{selected.name}</p></div></> : <p className="character-picker-label">Tap a character below to choose it.</p>}
    </div>
    <div className="character-picker-tabs" role="tablist" aria-label="Character categories">
      {CHARACTER_CATEGORIES.filter(([key]) => counts[key] > 0).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={category === key} className={category === key ? 'is-active' : ''} onClick={() => setCategory(key)}>{label}</button>)}
    </div>
    <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search characters…" aria-label="Search characters" className="character-picker-search" />
    <div className="character-picker-grid" role="radiogroup" aria-label="Available characters">
      {visible.map((character) => {
        const active = character.id === value;
        return <button key={character.id} type="button" role="radio" aria-checked={active} className={`character-card ${active ? 'is-selected' : ''}`} onClick={() => onChange(character.id)}>
          <CharacterArt character={character} />
          <span className="character-card-name">{character.name}</span>
          {current?.id === character.id && <span className="character-card-badge">Current</span>}
          {active && <span className="character-card-check" aria-hidden="true">✓</span>}
        </button>;
      })}
      {!visible.length && <p className="character-picker-empty">No characters match your search.</p>}
    </div>
  </div>;
}

// Full-screen sheet around the picker (used in the RSVP form). onSelect(null) = "pick for me".
export function CharacterPickerModal({ characters, value, onSelect, onClose }) {
  const [draft, setDraft] = useState(value || '');
  return <div className="character-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="character-sheet" role="dialog" aria-modal="true" aria-label="Choose your character">
      <div className="character-sheet-head">
        <p className="character-sheet-title">Choose your character</p>
        <button type="button" className="character-sheet-close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <p className="character-sheet-note">You and your companion will share this character in the games.</p>
      <CharacterPicker characters={characters} value={draft} onChange={setDraft} />
      <div className="character-sheet-actions">
        <button type="button" className="character-sheet-secondary" onClick={() => onSelect(null)}>Pick one for me</button>
        <button type="button" className="character-sheet-primary" disabled={!draft} onClick={() => onSelect(draft)}>Use this character</button>
      </div>
    </div>
  </div>;
}
