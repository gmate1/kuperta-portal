import { useEffect, useState } from 'react';
import { api, formatHuf } from '../api.js';
import { useAuth } from '../auth.jsx';
import ErrorBox from '../components/ErrorBox.jsx';

// Szolgáltatás-katalógus: innen jönnek az árajánlat-tételek ÉS a weboldal árlistája.
const EMPTY = { name: '', description: '', unit: 'alkalom', unit_price: '', vat_rate: 27, is_active: true };

export default function Services() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null); // { id?, ...mezők }
  const [error, setError] = useState(null);

  const load = () => api.get('/services?all=true').then(setItems).catch(setError);
  useEffect(() => { load(); }, []);

  const edit = (s) => {
    setError(null);
    setForm(s ? { ...s, description: s.description || '', unit_price: Number(s.unit_price), vat_rate: Number(s.vat_rate) } : { ...EMPTY });
  };

  const save = async (e) => {
    e.preventDefault();
    setError(null);
    const body = {
      name: form.name, description: form.description || null, unit: form.unit,
      unit_price: Number(form.unit_price), vat_rate: Number(form.vat_rate), is_active: !!form.is_active,
    };
    try {
      if (form.id) await api.put(`/services/${form.id}`, body);
      else await api.post('/services', body);
      setForm(null);
      load();
    } catch (err) {
      setError(err);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <>
      <div className="toolbar">
        <h2>Szolgáltatások és árak</h2>
        <div className="spacer" />
        {isAdmin && <button className="primary" onClick={() => edit(null)}>Új szolgáltatás</button>}
      </div>
      <p className="muted small">
        Az itt megadott nettó árak jelennek meg az árajánlat-tételeknél és a kuperta.hu árlistáján is.
        Az inaktív szolgáltatás egyik helyen sem látszik, de a korábbi ajánlatokban megmarad.
        {!isAdmin && ' Módosítani csak adminisztrátor tud.'}
      </p>

      {form && (
        <form className="card form-grid" onSubmit={save}>
          <h3 className="span2">{form.id ? 'Szolgáltatás módosítása' : 'Új szolgáltatás'}</h3>
          <label className="span2">Megnevezés<input value={form.name} onChange={set('name')} required minLength={2} /></label>
          <label className="span2">Leírás (a weboldalon: mit kap az ügyfél)<input value={form.description} onChange={set('description')} /></label>
          <div className="row2">
            <label>Nettó egységár (Ft)<input type="number" min="0" step="1" value={form.unit_price} onChange={set('unit_price')} required /></label>
            <label>Egység<input value={form.unit} onChange={set('unit')} required /></label>
          </div>
          <div className="row2">
            <label>
              ÁFA
              <select value={form.vat_rate} onChange={set('vat_rate')}>
                <option value={27}>27%</option><option value={18}>18%</option><option value={5}>5%</option><option value={0}>0%</option>
              </select>
            </label>
            <label className="check"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Aktív (megjelenik)</label>
          </div>
          <div className="span2"><ErrorBox error={error} /></div>
          <div className="span2 actions">
            <button type="button" onClick={() => setForm(null)}>Mégse</button>
            <button className="primary">Mentés</button>
          </div>
        </form>
      )}

      {!form && <ErrorBox error={error} />}
      <div className="card">
        <table>
          <thead>
            <tr><th>Megnevezés</th><th>Egység</th><th className="num">Nettó ár</th><th className="num">ÁFA</th><th>Állapot</th><th /></tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id} className={s.is_active ? '' : 'muted'}>
                <td>{s.name}{s.description && <div className="muted small">{s.description}</div>}</td>
                <td>{s.unit}</td>
                <td className="num">{formatHuf(s.unit_price)}</td>
                <td className="num">{Number(s.vat_rate)}%</td>
                <td>{s.is_active ? 'Aktív' : 'Inaktív'}</td>
                <td className="num">{isAdmin && <button className="link" onClick={() => edit(s)}>Módosítás</button>}</td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={6} className="muted">Még nincs szolgáltatás.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
