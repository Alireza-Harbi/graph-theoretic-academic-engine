import { useState, type FormEvent, type ReactNode } from 'react';

interface Props {
  submit: (fields: Record<string, string>) => Promise<void>;
  children: ReactNode;
  label: string;
  danger?: string;
  reset?: boolean;
}

export function EditorForm({ submit, children, label, danger, reset }: Props) {
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (danger && !window.confirm(danger)) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setError('');
    setSaved(false);
    try {
      await submit(values);
      if (reset) form.reset();
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return <form onSubmit={handle} onChange={() => { setSaved(false); setError(''); }}>
    {children}
    <button className={danger ? 'danger' : ''} type="submit">{label}</button>
    {error && <span role="alert">{error}</span>}
    {saved && !danger && <small role="status">Saved</small>}
  </form>;
}

export function Grade({ value = 15 }: { value?: number }) {
  return <label>Grade<input name="grade" type="number" required min="0" max="20" step="any" defaultValue={value}/></label>;
}

export function CoursePicker({ codes }: { codes: string[] }) {
  return <label>Course<select name="course_id" required defaultValue="">
    <option disabled value="">Choose a course</option>
    {codes.map(code => <option key={code}>{code}</option>)}
  </select></label>;
}
