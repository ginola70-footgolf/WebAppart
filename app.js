const p = ["https:/", "www." + "gstatic" + ".com", "firebasejs", "10.8.0", ""].join("/");
const { initializeApp } = await import(p + "firebase-app.js");
const { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } = await import(p + "firebase-auth.js");
const { getFirestore, collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc } = await import(p + "firebase-firestore.js");


// ==========================================
// 1. INCOLLA QUI LA TUA CONFIGURAZIONE FIREBASE
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyDHUgMYnPf6zthI2K9wOKcLYNrYdzICKpk",
  authDomain: "webappart-1a077.firebaseapp.com",
  projectId: "webappart-1a077",
  storageBucket: "webappart-1a077.firebasestorage.app",
  messagingSenderId: "918026740513",
  appId: "1:918026740513:web:f733ddbde8de3ca46c5460"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let apartmentsData = [];
let unsubscribeSnapshot = null;

// Elementi DOM
const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const loginForm = document.getElementById('login-form');
const authError = document.getElementById('auth-error');
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

// ==========================================
// 2. GESTIONE AUTENTICAZIONE
// ==========================================
onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUser = user;
    document.getElementById('user-email-display').textContent = user.email;
    authSection.classList.add('hidden');
    appSection.classList.remove('hidden');
    ascoltaAppartamenti(user.email);
  } else {
    currentUser = null;
    if (unsubscribeSnapshot) unsubscribeSnapshot();
    authSection.classList.remove('hidden');
    appSection.classList.add('hidden');
  }
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  authError.classList.add('hidden');

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    authError.textContent = "Credenziali non valide o utente non abilitato.";
    authError.classList.remove('hidden');
  }
});

document.getElementById('logout-btn').addEventListener('click', () => signOut(auth));

// ==========================================
// 3. LETTURA DATI IN TEMPO REALE (FIRESTORE)
// ==========================================
function ascoltaAppartamenti(userEmail) {
  const q = query(
    collection(db, "apartments"),
    where("authorizedUsers", "array-contains", userEmail.toLowerCase())
  );

  unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
    apartmentsData = [];
    snapshot.forEach((doc) => {
      apartmentsData.push({ id: doc.id, ...doc.data() });
    });
    renderDashboard();
    renderApartments();
  });
}

// ==========================================
// 4. DASHBOARD & ALERT SCADENZE
// ==========================================
function renderDashboard() {
  let totaleSpese = 0;
  let totaleDaPagare = 0;
  let totaleEntrate = 0;
  let alerts = [];

  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  const limiteAlert = new Date(oggi);
  limiteAlert.setDate(oggi.getDate() + 7); // Alert entro 7 giorni

  apartmentsData.forEach(apt => {
    (apt.entrate || []).forEach(entrata => {
      totaleEntrate += parseFloat(entrata.importo) || 0;
    });

    const spese = apt.spese || [];
    spese.forEach(spesa => {
      const importo = parseFloat(spesa.importo) || 0;
      totaleSpese += importo;

      if (!spesa.pagata) {
        totaleDaPagare += importo;
        const dataScad = new Date(spesa.dataScadenza);
        dataScad.setHours(0, 0, 0, 0);

        if (dataScad <= limiteAlert) {
          alerts.push({
            aptNome: apt.nome,
            descrizione: spesa.descrizione,
            importo: importo,
            dataScadenza: spesa.dataScadenza,
            scaduta: dataScad < oggi
          });
        }
      }
    });
  });

  document.getElementById('stat-apartments').textContent = apartmentsData.length;
  document.getElementById('stat-total-expenses').textContent = `€ ${totaleSpese.toFixed(2)}`;
  document.getElementById('stat-unpaid-expenses').textContent = `€ ${totaleDaPagare.toFixed(2)}`;
  document.getElementById('stat-total-income').textContent = `€ ${totaleEntrate.toFixed(2)}`;

  const alertsContainer = document.getElementById('alerts-container');
  const alertsList = document.getElementById('alerts-list');
  alertsList.innerHTML = '';

  if (alerts.length > 0) {
    alertsContainer.classList.remove('hidden');
    alerts.forEach(a => {
      const li = document.createElement('li');
      const badge = a.scaduta 
        ? `<span class="font-bold underline">SCADUTA</span>` 
        : `<span class="font-semibold">In scadenza</span>`;
      li.innerHTML = `• <strong>${a.aptNome}</strong>: ${a.descrizione} (€ ${a.importo.toFixed(2)}) - ${badge} il ${a.dataScadenza}`;
      alertsList.appendChild(li);
    });
  } else {
    alertsContainer.classList.add('hidden');
  }
}

// ==========================================
// 5. RENDER APPARTAMENTI, SPESE ED ENTRATE
// ==========================================
function renderApartments() {
  const grid = document.getElementById('apartments-grid');
  grid.innerHTML = '';

  if (apartmentsData.length === 0) {
    grid.innerHTML = `<p class="text-slate-500 col-span-2 text-center py-8">Nessun appartamento associato a questo account.</p>`;
    return;
  }

  apartmentsData.forEach(apt => {
    const spese = apt.spese || [];
    const entrate = apt.entrate || [];
    const card = document.createElement('div');
    card.className = "bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between p-5";

    let speseHTML = spese.length === 0 
      ? `<p class="text-sm text-slate-400 italic py-2">Nessuna spesa registrata.</p>`
      : `<div class="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1 mt-3">
          ${spese.map((s, idx) => `
            <div class="flex justify-between items-center p-2.5 rounded-lg border ${s.pagata ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-300'}">
              <div>
                <p class="font-medium text-sm ${s.pagata ? 'line-through text-slate-500' : ''}">${s.descrizione}</p>
                <p class="text-xs text-slate-500">Scad: ${s.dataScadenza} • <strong>€ ${parseFloat(s.importo).toFixed(2)}</strong></p>
              </div>
              <div class="flex items-center gap-2">
                <button onclick="togglePagata('${apt.id}', ${idx})" class="text-xs px-2 py-1 rounded ${s.pagata ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">
                  ${s.pagata ? 'Pagata ✓' : 'Da pagare'}
                </button>
                <button onclick="eliminaSpesa('${apt.id}', ${idx})" class="text-red-400 hover:text-red-600 text-sm font-bold px-1" title="Elimina spesa">✕</button>
              </div>
            </div>
          `).join('')}
        </div>`;

    let entrateHTML = entrate.length === 0
      ? `<p class="text-sm text-slate-400 italic py-2">Nessuna entrata registrata.</p>`
      : `<div class="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1 mt-3">
          ${entrate.map((entrata, idx) => `
            <div class="flex justify-between items-center p-2.5 rounded-lg border bg-emerald-50 border-emerald-200">
              <div>
                <p class="font-medium text-sm">${escapeHTML(entrata.descrizione)}</p>
                <p class="text-xs text-slate-500">Data: ${escapeHTML(entrata.data)} • <strong>€ ${parseFloat(entrata.importo).toFixed(2)}</strong></p>
              </div>
              <button onclick="eliminaEntrata('${apt.id}', ${idx})" class="text-red-400 hover:text-red-600 text-sm font-bold px-1" title="Elimina entrata">✕</button>
            </div>
          `).join('')}
        </div>`;

    card.innerHTML = `
      <div>
        <div class="flex justify-between items-start border-b pb-3">
          <div>
            <h3 class="font-bold text-lg text-slate-800">${apt.nome}</h3>
            <p class="text-xs text-slate-500">${apt.indirizzo}</p>
          </div>
          <div class="flex gap-1.5">
            <button onclick="esportaJSON('${apt.id}')" class="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded font-medium" title="Scarica backup JSON">📥 JSON</button>
            <button onclick="eliminaAppartamento('${apt.id}')" class="text-xs bg-red-50 hover:bg-red-100 text-red-600 px-2.5 py-1.5 rounded font-medium" title="Elimina appartamento">🗑️</button>
          </div>
        </div>
        ${speseHTML}
        <div class="mt-4 pt-3 border-t">
          <h4 class="font-semibold text-sm text-emerald-800">Entrate</h4>
          ${entrateHTML}
        </div>
      </div>
      <div class="mt-4 pt-3 border-t flex justify-between items-center">
        <span class="text-xs text-slate-400">Utenti: ${apt.authorizedUsers.length}</span>
        <div class="flex flex-wrap justify-end gap-2">
          <button onclick="apriModaleEntrata('${apt.id}')" class="text-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold px-3 py-1.5 rounded-lg transition">
            + Aggiungi Entrata
          </button>
          <button onclick="apriModaleSpesa('${apt.id}')" class="text-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold px-3 py-1.5 rounded-lg transition">
            + Aggiungi Spesa
          </button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

// ==========================================
// 6. AGGIUNTA / MODIFICA APPARTAMENTI E SPESE
// ==========================================
const modalApt = document.getElementById('modal-apt');
document.getElementById('open-add-apt-btn').onclick = () => { modalApt.classList.remove('hidden'); modalApt.classList.add('flex'); };
document.getElementById('close-apt-modal').onclick = () => { modalApt.classList.add('hidden'); modalApt.classList.remove('flex'); };

document.getElementById('form-add-apt').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('apt-name').value.trim();
  const indirizzo = document.getElementById('apt-address').value.trim();
  const extraUsers = document.getElementById('apt-users').value
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(email => email.length > 0);

  const authorizedUsers = Array.from(new Set([currentUser.email.toLowerCase(), ...extraUsers]));

  await addDoc(collection(db, "apartments"), {
    nome,
    indirizzo,
    authorizedUsers,
    spese: [],
    entrate: []
  });

  e.target.reset();
  modalApt.classList.add('hidden');
  modalApt.classList.remove('flex');
});

const modalExp = document.getElementById('modal-expense');
const modalIncome = document.getElementById('modal-income');
window.apriModaleEntrata = (aptId) => {
  document.getElementById('income-apt-id').value = aptId;
  modalIncome.classList.remove('hidden');
  modalIncome.classList.add('flex');
};
document.getElementById('close-income-modal').onclick = () => {
  modalIncome.classList.add('hidden');
  modalIncome.classList.remove('flex');
};

document.getElementById('form-add-income').addEventListener('submit', async (e) => {
  e.preventDefault();
  const aptId = document.getElementById('income-apt-id').value;
  const apt = apartmentsData.find(a => a.id === aptId);
  if (!apt) return;

  const nuovaEntrata = {
    descrizione: document.getElementById('income-desc').value.trim(),
    importo: parseFloat(document.getElementById('income-amount').value),
    data: document.getElementById('income-date').value
  };
  await updateDoc(doc(db, "apartments", aptId), {
    entrate: [...(apt.entrate || []), nuovaEntrata]
  });
  e.target.reset();
  modalIncome.classList.add('hidden');
  modalIncome.classList.remove('flex');
});

window.apriModaleSpesa = (aptId) => {
  document.getElementById('exp-apt-id').value = aptId;
  modalExp.classList.remove('hidden');
  modalExp.classList.add('flex');
};
document.getElementById('close-exp-modal').onclick = () => { modalExp.classList.add('hidden'); modalExp.classList.remove('flex'); };

document.getElementById('form-add-expense').addEventListener('submit', async (e) => {
  e.preventDefault();
  const aptId = document.getElementById('exp-apt-id').value;
  const apt = apartmentsData.find(a => a.id === aptId);
  if (!apt) return;

  const nuovaSpesa = {
    descrizione: document.getElementById('exp-desc').value.trim(),
    importo: parseFloat(document.getElementById('exp-amount').value),
  dataScadenza: document.getElementById('exp-date').value,
  pagata: document.getElementById('exp-paid').checked
  };
  const speseAggiornate = [...(apt.spese || []), nuovaSpesa];
  await updateDoc(doc(db, "apartments", aptId), { spese: speseAggiornate });
  e.target.reset();
  modalExp.classList.add('hidden');
  modalExp.classList.remove('flex');
  });
  window.togglePagata = async (aptId, index) => {
  const apt = apartmentsData.find(a => a.id === aptId);
  const speseAggiornate = [...apt.spese];
  speseAggiornate[index].pagata = !speseAggiornate[index].pagata;
  await updateDoc(doc(db, "apartments", aptId), { spese: speseAggiornate });
  };
  window.eliminaSpesa = async (aptId, index) => {
  if (!confirm("Eliminare questa spesa?")) return;
  const apt = apartmentsData.find(a => a.id === aptId);
  const speseAggiornate = apt.spese.filter((_, i) => i !== index);
  await updateDoc(doc(db, "apartments", aptId), { spese: speseAggiornate });
  };
  window.eliminaEntrata = async (aptId, index) => {
  if (!confirm("Eliminare questa entrata?")) return;
  const apt = apartmentsData.find(a => a.id === aptId);
  if (!apt) return;
  const entrateAggiornate = (apt.entrate || []).filter((_, i) => i !== index);
  await updateDoc(doc(db, "apartments", aptId), { entrate: entrateAggiornate });
  };
  window.eliminaAppartamento = async (aptId) => {
  if (!confirm("Sei sicuro di voler eliminare questo appartamento, tutte le sue spese e le sue entrate?")) return;
  await deleteDoc(doc(db, "apartments", aptId));
  };
  // ==========================================
  // 7. EXPORT & IMPORT JSON
  // ==========================================
window.esportaJSON = (aptId) => {
  const apt = apartmentsData.find(a => a.id === aptId);
  if (!apt) return;

  // Rimuoviamo l'ID interno di Firestore prima di esportare
  const { id, ...datiEsportabili } = apt;
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(datiEsportabili, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `${apt.nome.replace(/\s+/g, '_')}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
};

document.getElementById('import-json-input').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
  try {
  const dati = JSON.parse(e.target.result);
  if (!dati.nome || !Array.isArray(dati.spese)) {
  throw new Error("Formato non valido");
  }
  const users = Array.isArray(dati.authorizedUsers) ? dati.authorizedUsers : [];
  if (!users.includes(currentUser.email.toLowerCase())) {
  users.push(currentUser.email.toLowerCase());
}
await addDoc(collection(db, "apartments"), {
  nome: dati.nome,
  indirizzo: dati.indirizzo || "Indirizzo non specificato",
  authorizedUsers: users,
  spese: dati.spese,
  entrate: Array.isArray(dati.entrate) ? dati.entrate : []
});
      alert(`Appartamento "${dati.nome}" importato con successo!`);
    } catch (err) {
      alert("Errore: il file JSON selezionato non è valido.");
    }
    event.target.value = ''; // Reset input
  };
  reader.readAsText(file);
});
