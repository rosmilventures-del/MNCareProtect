
import React, { useState, useEffect } from 'react';
import axios from 'axios';

function App(){
  const [facilities, setFacilities] = useState([]);
  const [selected, setSelected] = useState(null);
  const [name, setName] = useState('');
  const [cnaName, setCnaName] = useState('');
  const [incType, setIncType] = useState('other');
  const [incDesc, setIncDesc] = useState('');
  const [message, setMessage] = useState('');

  useEffect(()=>{ fetchFacilities(); },[]);

  async function fetchFacilities(){
    try {
      const res = await axios.get('/api/facilities');
      setFacilities(res.data);
    } catch(e){ console.error(e); setMessage('Failed to load facilities'); }
  }

  async function addFacility(){
    if(!name) return alert('Enter facility name');
    await axios.post('/api/facilities', { name });
    setName('');
    fetchFacilities();
  }

  async function addCNA(){
    if(!selected) return alert('Select facility');
    if(!cnaName) return alert('Enter CNA name');
    await axios.post('/api/cnas', { facility_id: selected.id, name: cnaName });
    setCnaName('');
    alert('CNA added');
  }

  async function reportIncident(){
    if(!selected) return alert('Select facility');
    await axios.post('/api/incidents', { facility_id: selected.id, cna_id: '', type: incType, description: incDesc });
    setIncDesc('');
    alert('Incident reported');
  }

  async function runScore(){
    if(!selected) return alert('Select facility');
    const res = await axios.post(`/api/score/facility/${selected.id}`);
    alert('Facility score: '+res.data.score);
  }

  return (
    <div style={{padding:20,fontFamily:'Arial',maxWidth:900,margin:'0 auto'}}>
      <h1>MN Care Protect — Demo</h1>
      <p style={{color:'#666'}}>Simple demo. Deploy to Render using PostgreSQL for persistent storage.</p>

      <section style={{display:'flex',gap:20}}>
        <div style={{flex:1}}>
          <h3>Facilities</h3>
          <ul>
            {facilities.map(f => (
              <li key={f.id} style={{marginBottom:6,cursor:'pointer'}} onClick={()=>setSelected(f)}>
                {f.name}
              </li>
            ))}
          </ul>
          <input placeholder="New facility name" value={name} onChange={e=>setName(e.target.value)} />
          <button onClick={addFacility} style={{marginLeft:8}}>Add Facility</button>
        </div>

        <div style={{flex:1}}>
          <h3>Selected</h3>
          {selected ? (
            <>
              <div><strong>{selected.name}</strong></div>
              <div style={{marginTop:8}}>
                <input placeholder="CNA name" value={cnaName} onChange={e=>setCnaName(e.target.value)} />
                <button onClick={addCNA} style={{marginLeft:8}}>Add CNA</button>
              </div>

              <div style={{marginTop:12}}>
                <select value={incType} onChange={e=>setIncType(e.target.value)}>
                  <option value="other">Other</option>
                  <option value="financial">Financial exploitation</option>
                </select>
                <div style={{marginTop:6}}>
                  <textarea placeholder="Incident description" value={incDesc} onChange={e=>setIncDesc(e.target.value)} rows={3} style={{width:'100%'}} />
                  <button onClick={reportIncident} style={{marginTop:6}}>Report Incident</button>
                </div>
              </div>

              <div style={{marginTop:12}}>
                <button onClick={runScore}>Run Facility Score</button>
              </div>
            </>
          ) : <div>Select a facility</div>}
        </div>
      </section>

      <div style={{marginTop:20,color:'#666'}}>{message}</div>
    </div>
  );
}

export default App;
