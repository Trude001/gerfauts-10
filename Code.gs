/**
 * Les Gerfauts de Montauban - remise partenaires -10 %
 * À coller dans Extensions > Apps Script du Google Sheet du club.
 * 1. Renseigner URL_PAGE, puis exécuter une fois la fonction installer().
 * 2. Déployer > Application Web (exécuter en tant que : Moi ; accès : Tout le monde).
 */
const URL_PAGE = 'REMPLACEZ_PAR_URL_DE_LA_PAGE'; // ex. https://compte-du-club.github.io/gerfauts-10/
const RESTAURANTS = ['Il Popolo', "La Côte et l'Arête"];
const MAX_PERSONNES = 5;
const MAX_ECHECS = 5; // essais ratés sur un même numéro avant blocage
const DUREE_BLOCAGE = 600; // secondes
const FUSEAU = 'Europe/Paris';

const FEUILLES = {
  Licencies: ['Num_Licence', 'Nom', 'Prenom', 'Actif', 'Email', 'Jeton', 'Lien_Envoye_Le'],
  Passages: ['Horodatage', 'Jour', 'Num_Licence', 'Nom', 'Prenom', 'Restaurant', 'Nb_Personnes'],
};

// ---------- Installation et menu ----------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Gerfauts')
    .addItem('Mettre à jour le bilan', 'majBilan')
    .addSeparator()
    .addItem('Envoyer les liens personnels en attente', 'envoyerLiens')
    .addItem('Remplacer le lien de la ligne sélectionnée', 'remplacerLien')
    .addToUi();
}

/** Crée les onglets manquants. Ne touche pas à un onglet déjà présent. */
function installer() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(FEUILLES).forEach((nom) => {
    if (ss.getSheetByName(nom)) return;
    const feuille = ss.insertSheet(nom);
    const entetes = FEUILLES[nom];
    // Texte brut : conserve les zéros en tête des numéros de licence.
    const colonnesTexte = nom === 'Licencies' ? [1] : [2, 3];
    colonnesTexte.forEach((c) => {
      feuille.getRange(1, c, feuille.getMaxRows(), 1).setNumberFormat('@');
    });
    feuille.getRange(1, 1, 1, entetes.length).setValues([entetes]).setFontWeight('bold');
    feuille.setFrozenRows(1);
  });
}

// ---------- Liens personnels ----------

/** Écrit à chaque licencié actif qui a un email et n'a pas encore reçu son lien. */
function envoyerLiens() {
  const ui = SpreadsheetApp.getUi();
  if (!pageConfiguree(ui)) return;
  const attente = lireLignes('Licencies')
    .map((ligne, i) => ({ ligne, numero: i + 2 }))
    .filter(({ ligne }) => ligne[0] && ligne[4] && !ligne[6] && estActif(ligne));
  const lot = attente.slice(0, MailApp.getRemainingDailyQuota());
  if (!lot.length) {
    ui.alert(attente.length ? 'Quota d\'emails du jour atteint. Relancez demain.' : 'Aucun lien en attente.');
    return;
  }
  const question = `Envoyer ${lot.length} email(s) sur ${attente.length} en attente ?`;
  if (ui.alert(question, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  const echecs = [];
  lot.forEach(({ ligne, numero }) => {
    try {
      envoyerLien(numero, ligne, String(ligne[5] || '') || Utilities.getUuid());
    } catch (err) {
      console.error(err);
      echecs.push(numero);
    }
  });
  ui.alert(`${lot.length - echecs.length} email(s) envoyé(s).` + (echecs.length ? ` Échec aux lignes : ${echecs.join(', ')}.` : ''));
}

/** Lien perdu ou partagé : l'ancien cesse de fonctionner, un nouveau est envoyé. */
function remplacerLien() {
  const ui = SpreadsheetApp.getUi();
  if (!pageConfiguree(ui)) return;
  const feuille = SpreadsheetApp.getActiveSheet();
  const numero = feuille.getActiveRange().getRow();
  const ligne = feuille.getName() === 'Licencies' ? lireLignes('Licencies')[numero - 2] : null;
  if (!ligne || !ligne[4] || !estActif(ligne)) {
    ui.alert('Sélectionnez, dans Licencies, un licencié actif avec un email.');
    return;
  }
  const question = `Remplacer le lien de ${ligne[2]} ${ligne[1]} et l'envoyer à ${ligne[4]} ?`;
  if (ui.alert(question, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  envoyerLien(numero, ligne, Utilities.getUuid());
  ui.alert('Nouveau lien envoyé.');
}

function envoyerLien(numero, ligne, jeton) {
  const feuille = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Licencies');
  feuille.getRange(numero, 6).setValue(jeton);
  MailApp.sendEmail({
    to: String(ligne[4]).trim(),
    name: 'Les Gerfauts de Montauban',
    subject: `Remise -10 % au restaurant : le lien personnel de ${ligne[2]}`,
    body: [
      `Bonjour ${ligne[2]},`,
      '',
      `Les Gerfauts ont négocié 10 % de remise chez ${RESTAURANTS.join(' et ')}.`,
      '',
      'Voici ton lien personnel, à garder dans tes favoris :',
      `${URL_PAGE}#p=${jeton}`,
      '',
      'Au moment de payer : ouvre le lien, choisis le restaurant et le nombre de personnes, puis montre le badge vert.',
      `La remise porte sur toute l'addition, pour une table de ${MAX_PERSONNES} personnes maximum, en ta présence.`,
      '',
      'Ce lien est à ton nom : ne le partage pas. En cas de perte, demande au club de le remplacer.',
      'Le club enregistre chaque validation (nom, licence, restaurant, date, nombre de personnes) pour suivre le partenariat. Pour toute demande sur ces données, réponds à cet email.',
      '',
      'Les Gerfauts de Montauban',
    ].join('\n'),
  });
  feuille.getRange(numero, 7).setValue(new Date());
  SpreadsheetApp.flush();
}

function pageConfiguree(ui) {
  if (URL_PAGE.startsWith('https://')) return true;
  ui.alert('Renseignez d\'abord URL_PAGE en haut du script.');
  return false;
}

// ---------- Validation ----------

function doPost(e) {
  try {
    return repondre(valider(JSON.parse(e.postData.contents)));
  } catch (err) {
    console.error(err);
    return repondre({ ok: false, message: 'Service indisponible, réessayez dans un instant.' });
  }
}

function valider(data) {
  const restaurant = String(data.restaurant || '');
  const nbPersonnes = Number(data.nbPersonnes);

  if (!RESTAURANTS.includes(restaurant)) {
    return { ok: false, message: 'Choisissez un restaurant.' };
  }
  if (!Number.isInteger(nbPersonnes) || nbPersonnes < 1 || nbPersonnes > MAX_PERSONNES) {
    return { ok: false, message: `La remise est réservée aux tables de ${MAX_PERSONNES} personnes maximum.` };
  }

  const { licencie, refus } = data.jeton ? identifierParJeton(data.jeton) : identifierParNom(data);
  if (refus) return { ok: false, ...refus };

  const maintenant = new Date();
  const jour = Utilities.formatDate(maintenant, FUSEAU, 'yyyy-MM-dd');
  enregistrerPassage(maintenant, jour, licencie, restaurant, nbPersonnes);

  const [h, m, s] = Utilities.formatDate(maintenant, FUSEAU, 'HH:mm:ss').split(':').map(Number);
  return {
    ok: true,
    titulaire: `${licencie.prenom} ${licencie.nom.charAt(0)}.`,
    restaurant,
    nbPersonnes,
    jour,
    expireDans: 86400 - (h * 3600 + m * 60 + s), // secondes jusqu'à minuit
  };
}

function identifierParJeton(jeton) {
  const licencie = trouverLicencie((l) => l[5] && String(l[5]) === String(jeton));
  if (licencie) return { licencie };
  return { refus: { lienInvalide: true, message: 'Ce lien n\'est plus valable. Saisissez votre licence et votre nom.' } };
}

function identifierParNom(data) {
  const licence = normaliserLicence(data.licence);
  const nom = normaliserNom(data.nom);
  if (!licence || !nom || licence.length > 40) {
    return { refus: { message: 'Saisissez votre numéro de licence et votre nom.' } };
  }
  const cache = CacheService.getScriptCache();
  const cle = `echecs_${licence}`;
  const echecs = Number(cache.get(cle) || 0);
  if (echecs >= MAX_ECHECS) {
    return { refus: { message: 'Trop d\'essais. Réessayez dans 10 minutes.' } };
  }
  const licencie = trouverLicencie((l) => normaliserLicence(l[0]) === licence && normaliserNom(l[1]) === nom);
  if (licencie) return { licencie };
  cache.put(cle, String(echecs + 1), DUREE_BLOCAGE);
  // Même message dans tous les cas : ne pas révéler qu'un numéro existe.
  return { refus: { message: 'Licence et nom non reconnus. Vérifiez votre saisie.' } };
}

function trouverLicencie(critere) {
  const ligne = lireLignes('Licencies').find(critere);
  if (!ligne || !estActif(ligne)) return null;
  return { licence: normaliserLicence(ligne[0]), nom: String(ligne[1]).trim(), prenom: String(ligne[2]).trim() };
}

function estActif(ligne) {
  return normaliserNom(ligne[3]) !== 'NON';
}

/** Une seule ligne par licencié, restaurant et jour ; une revalidation met à jour le nombre. */
function enregistrerPassage(maintenant, jour, licencie, restaurant, nbPersonnes) {
  const verrou = LockService.getScriptLock();
  verrou.waitLock(10000);
  try {
    const feuille = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Passages');
    const index = lireLignes('Passages').findIndex(
      (l) => texteJour(l[1]) === jour && normaliserLicence(l[2]) === licencie.licence && l[5] === restaurant
    );
    if (index >= 0) {
      feuille.getRange(index + 2, 7).setValue(nbPersonnes);
    } else {
      feuille.appendRow([maintenant, jour, licencie.licence, licencie.nom, licencie.prenom, restaurant, nbPersonnes]);
    }
    SpreadsheetApp.flush();
  } finally {
    verrou.releaseLock();
  }
}

// ---------- Bilan pour le renouvellement ----------

function majBilan() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const feuille = ss.getSheetByName('Bilan') || ss.insertSheet('Bilan');
  const lignes = calculerBilan(lireLignes('Passages'));
  feuille.clearContents();
  feuille.getRange(1, 1, lignes.length, 1).setNumberFormat('@');
  feuille.getRange(1, 1, lignes.length, lignes[0].length).setValues(lignes);
}

function calculerBilan(passages) {
  const groupes = {};
  passages.forEach((l) => {
    ['Total', texteJour(l[1]).slice(0, 7)].forEach((periode) => {
      const cle = `${periode}|${l[5]}`;
      const g = (groupes[cle] = groupes[cle] || { passages: 0, couverts: 0, parLicence: {} });
      const licence = normaliserLicence(l[2]);
      g.passages += 1;
      g.couverts += Number(l[6]);
      g.parLicence[licence] = (g.parLicence[licence] || 0) + 1;
    });
  });
  const lignes = Object.keys(groupes).sort().map((cle) => {
    const g = groupes[cle];
    const nombres = Object.values(g.parLicence);
    return [...cle.split('|'), g.passages, g.couverts, nombres.length, nombres.filter((n) => n > 1).length];
  });
  return [['Periode', 'Restaurant', 'Passages', 'Couverts', 'Licencies_Uniques', 'Venus_Plusieurs_Fois'], ...lignes];
}

// ---------- Outils ----------

function lireLignes(nom) {
  const feuille = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nom);
  return feuille.getDataRange().getValues().slice(1);
}

function texteJour(valeur) {
  return valeur instanceof Date ? Utilities.formatDate(valeur, FUSEAU, 'yyyy-MM-dd') : String(valeur);
}

function normaliserLicence(valeur) {
  return String(valeur || '').replace(/\s/g, '').toUpperCase();
}

function normaliserNom(valeur) {
  return String(valeur || '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase();
}

function repondre(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}
