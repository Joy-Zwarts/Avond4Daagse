document.addEventListener('DOMContentLoaded', () => {
  const volunteers = {jan:'Jan de Vries',sarah:'Sarah Meijer',peter:'Peter Klaassen',lisa:'Lisa Bakker'};
  const defaultShifts = [
    {id:'shift-1',type:'Opbouw',date:'2027-05-17',startTime:'14:00',endTime:'17:00',required:6,registrations:[]},
    {id:'shift-2',type:'Tijdens Avond4daagse',date:'2027-05-17',startTime:'17:00',endTime:'21:30',required:12,registrations:[]},
    {id:'shift-3',type:'Afbouw',date:'2027-05-17',startTime:'21:00',endTime:'22:30',required:5,registrations:[]}
  ];
  const getShifts = () => { try { const saved=JSON.parse(localStorage.getItem('avond4daagseShifts')); return Array.isArray(saved) ? saved : defaultShifts; } catch { return defaultShifts; } };
  const saveShifts = shifts => localStorage.setItem('avond4daagseShifts',JSON.stringify(shifts));
  const labelDate = date => new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(`${date}T12:00:00`));
  function render() {
    const shifts=getShifts();
    document.querySelector('#shift-list').innerHTML=shifts.length ? shifts.sort((a,b)=>`${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)).map(s => {
      const registrations=Array.isArray(s.registrations)?s.registrations:[]; const full=registrations.length>=Number(s.required);
      return `<article class="shift-card"><div class="shift-type">${s.type}</div><div class="shift-meta"><strong>${labelDate(s.date)}</strong><br>${s.startTime} – ${s.endTime}<br><span class="capacity">${registrations.length} van ${s.required} medewerkers ingeschreven</span><ul class="registrations">${registrations.map(id=>`<li class="registration">${volunteers[id] || id}</li>`).join('') || '<li>Nog geen inschrijvingen</li>'}</ul></div><div>${full?'<strong class="capacity">Vol</strong>':''}<button class="danger" data-delete="${s.id}" type="button">Verwijderen</button></div></article>`;
    }).join('') : '<p class="empty">Er zijn nog geen shifts geopend.</p>';
    document.querySelectorAll('[data-delete]').forEach(button=>button.addEventListener('click',()=>{saveShifts(getShifts().filter(s=>s.id!==button.dataset.delete));render()}));
  }
  document.querySelector('#shift-form').addEventListener('submit', event => {
    event.preventDefault(); const data=Object.fromEntries(new FormData(event.currentTarget));
    const message=document.querySelector('#form-message');
    if(data.startTime>=data.endTime){message.textContent='De eindtijd moet later zijn dan de begintijd.';return;}
    const shifts=getShifts();
    const duplicate=shifts.some(shift =>
      shift.type===data.type && shift.date===data.date &&
      shift.startTime===data.startTime && shift.endTime===data.endTime
    );
    if(duplicate){message.textContent='Deze shift bestaat al op deze datum en tijd. Kies een andere shift of tijd.';return;}
    shifts.push({id:`shift-${Date.now()}`,type:data.type,date:data.date,startTime:data.startTime,endTime:data.endTime,required:Number(data.required),registrations:[]});
    saveShifts(shifts); event.currentTarget.reset(); message.textContent='De shift is geopend en zichtbaar in Mijn Schema.'; render();
  });
  window.addEventListener('storage',e=>{if(e.key==='avond4daagseShifts')render()}); render();
});