import React from 'react';
import RoadbookCommissionsPrintSection from './RoadbookCommissionsPrintSection';
import RoadbookVolunteersPrintSheet from './volunteers/RoadbookVolunteersPrintSheet';
import { useTranslation } from '../LanguageContext';

/** Vue imprimable A4 de la feuille de route du concert / événement (contrastes nets, zéro aplat d'encre). */
export default function RoadbookPrintView({
  event = {}, allUsers = [], presentsByInstrument = {}, commissions = [],
  acceptedApplications = [], isManagerOrReferent = false
}) {
  const { t, locale } = useTranslation();
  const intlLocale = String(locale || '').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR';
  const parcours = event.parcours || {};
  const hebergement = event.hebergement || {};
  const logistique = event.logistiqueDepart || {};
  const contacts = event.contactsJourJ || {};
  const referentGroupe = (allUsers || []).find((u) => u.id === contacts.referentGroupeId);
  const voitures = event.covoiturage?.voitures || [];
  const hasParcours = Boolean(parcours.pointDepart || parcours.itineraire || parcours.pointArrivee);
  const hasHebergement = Boolean(hebergement.type || hebergement.adresse);

  const selectedMalles = Array.isArray(event.logistiqueMalles) && event.logistiqueMalles.length > 0
    ? event.logistiqueMalles
    : [
        logistique.maquillageRequis && t('eventRoadbookUi.kitMakeup'),
        logistique.trousseSecoursBouchons && t('eventRoadbookUi.kitFirstAid'),
        logistique.reserveBaguettes && t('eventRoadbookUi.kitSticksReserve'),
        ...(Array.isArray(event.mallesSpecifiques) ? event.mallesSpecifiques : [])
      ].filter(Boolean);

  return (
    <div className="roadbook-print-root bg-white text-black p-4 font-sans text-[10.5px] leading-tight">
      <style>{`@media print { @page { size: A4 portrait; margin: 8mm; } body { background: white !important; color: black !important; } .roadbook-no-print { display: none !important; } .roadbook-print-root { padding: 0 !important; width: 100% !important; } a { text-decoration: none !important; color: black !important; } }`}</style>

      {/* En-tête principal */}
      <div className="border-b-2 border-black pb-2 mb-2 flex justify-between items-start">
        <div>
          <span className="text-[9px] uppercase tracking-wider font-bold block text-neutral-600">
            {t('agenda.roadbookTitle')} • {event.type || t('eventRoadbookUi.concertTypeFallback')}
          </span>
          <h1 className="text-lg font-black tracking-tight text-black m-0 uppercase">
            {event.titre || t('eventRoadbookUi.eventFallback')}
          </h1>
          <div className="text-[11px] font-bold mt-0.5">
            📅 {event.date ? new Date(event.date).toLocaleDateString(intlLocale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}
            {event.lieu ? ` • 📍 ${event.lieu}` : ''}
          </div>
        </div>
        <div className="text-right border border-black p-1.5 rounded text-[9px] font-bold">
          <div>{t('agenda.meetingPoint')} : <strong>{event.horaireCovoiturage || t('eventRoadbookUi.notSpecified')}</strong></div>
          <div>{t('agenda.schedule')} : <strong>{event.horairesPassages || t('eventRoadbookUi.perOrganizationShort')}</strong></div>
        </div>
      </div>

      {/* Grille 2 Colonnes */}
      <div className="grid grid-cols-2 gap-3">
        {/* Colonne Gauche : Contacts, Convois & Hébergement */}
        <div className="flex flex-col gap-2.5">
          <div className="border border-black p-2 rounded">
            <h2 className="text-[10px] font-black uppercase border-b border-black pb-1 mb-1">📞 {t('agenda.keyContacts')}</h2>
            <div className="space-y-1">
              {contacts.referentOrgaNom && (
                <div>{t('agenda.orgContact')} : <strong>{contacts.referentOrgaNom}</strong> {contacts.referentOrgaTel && `(${contacts.referentOrgaTel})`}</div>
              )}
              {referentGroupe && (
                <div>{t('agenda.refContact')} : <strong>{referentGroupe.prenom} {referentGroupe.nom}</strong> {referentGroupe.telephone && `(${referentGroupe.telephone})`}</div>
              )}
              {(contacts.referentsPupitres || []).length > 0 && (
                <div className="pt-1 border-t border-dotted border-neutral-400 mt-1">
                  <span className="font-bold text-[9px] block">{t('eventRoadbookUi.sectionLeadersLabel')}</span>
                  <div className="grid grid-cols-2 gap-x-1 text-[9px]">
                    {contacts.referentsPupitres.map((rp, i) => {
                      const u = allUsers.find((user) => user.id === rp.memberId);
                      return <div key={i} className="truncate">• {rp.pupitre} : {u ? `${u.prenom} ${u.nom}` : '-'} {u?.telephone ? `(${u.telephone})` : ''}</div>;
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="border border-black p-2 rounded">
            <h2 className="text-[10px] font-black uppercase border-b border-black pb-1 mb-1">
              🚗 {voitures.length > 1
                ? t('eventRoadbookUi.convoysHeadingMany', { count: voitures.length })
                : t('eventRoadbookUi.convoysHeadingOne', { count: voitures.length })}
            </h2>
            {voitures.length === 0 ? (
              <div className="italic text-neutral-500 text-[9px]">{t('eventRoadbookUi.noVehicleConfiguredPrint')}</div>
            ) : (
              <div className="space-y-1.5">
                {voitures.map((v, i) => (
                  <div key={i} className="text-[9px] border-b border-dotted border-neutral-300 pb-1 last:border-none">
                    <span className="font-black">{t('eventRoadbookUi.carIndexPrefix', { index: i + 1 })} - {v.chauffeurNom}</span>
                    <span className="text-neutral-600 ml-1">
                      ({t('eventRoadbookUi.personsShort', { count: (v.passengers || []).filter((p) => p.isPassenger).length + 1 })})
                    </span>
                    <div className="text-neutral-700 truncate">
                      {t('eventRoadbookUi.passengersLabel')}{' '}
                      {(v.passengers || []).filter((p) => p.isPassenger).map((p) => p.name || p.nom).join(', ') || t('eventRoadbookUi.noneLower')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {hasHebergement && (
            <div className="border border-black p-2 rounded">
              <h2 className="text-[10px] font-black uppercase border-b border-black pb-1 mb-1">🏨 {t('agenda.accommodation')}</h2>
              {hebergement.type && <div>{t('eventRoadbookUi.typeLabel')} <strong>{hebergement.type}</strong></div>}
              {hebergement.adresse && <div>{t('eventRoadbookUi.addressLabel')} <strong>{hebergement.adresse}</strong></div>}
              {hebergement.codeAcces && <div>{t('eventRoadbookUi.accessCodesLabel')} <strong>{hebergement.codeAcces}</strong></div>}
              {hebergement.repartitionChambres && (
                <div className="text-[9px] text-neutral-700 mt-1 whitespace-pre-wrap">{hebergement.repartitionChambres}</div>
              )}
            </div>
          )}
        </div>

        {/* Colonne Droite : Parcours/Scène, Matériel & Dress code */}
        <div className="flex flex-col gap-2.5">
          <div className="border border-black p-2 rounded">
            <h2 className="text-[10px] font-black uppercase border-b border-black pb-1 mb-1">
              {event.formatJeu === 'deambulation'
                ? t('eventRoadbookUi.parcoursParadeHeading')
                : event.formatJeu === 'mixte'
                  ? t('eventRoadbookUi.parcoursMixedHeading')
                  : t('eventRoadbookUi.stagePlatformPrintHeading')}
            </h2>
            {hasParcours ? (
              <div className="space-y-1 text-[9.5px]">
                {parcours.pointDepart && <div>{t('agenda.departure')} : <strong>{parcours.pointDepart}</strong></div>}
                {parcours.itineraire && <div>{t('eventRoadbookUi.itineraryLabel')} <strong>{parcours.itineraire}</strong></div>}
                {parcours.pointArrivee && <div>{t('eventRoadbookUi.arrivalLabel')} <strong>{parcours.pointArrivee}</strong></div>}
                {parcours.ravitaillementEau && <div>{t('eventRoadbookUi.waterPrintLabel')} <strong>{parcours.ravitaillementEau}</strong></div>}
                {parcours.urlFichierParcours && (
                  <div className="text-[8.5px] font-mono break-all text-neutral-600 mt-1">
                    {t('eventRoadbookUi.mapPrintLabel')} {parcours.urlFichierParcours}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[9.5px]">
                <div>{t('agenda.location')} : <strong>{event.lieu || t('eventRoadbookUi.notSpecified')}</strong></div>
                <div>{t('agenda.schedule')} : <strong>{event.horairesPassages || t('eventRoadbookUi.perStageManager')}</strong></div>
              </div>
            )}
          </div>

          <div className="border border-black p-2 rounded">
            <h2 className="text-[10px] font-black uppercase border-b border-black pb-1 mb-1">
              🎒 {t('agenda.logisticsChecklist')}
            </h2>
            <div className="mb-1.5">
              <span className="font-bold text-[9px] block">{t('eventRoadbookUi.presentHeadcountPrint')}</span>
              <div className="flex flex-wrap gap-1 mt-0.5">
                {Object.entries(presentsByInstrument).map(([inst, members]) => (
                  <span key={inst} className="border border-black px-1.5 py-0.5 rounded text-[8.5px] font-bold">
                    {inst} : {members.length}
                  </span>
                ))}
              </div>
            </div>

            <div className="border-t border-dotted border-neutral-400 pt-1 text-[9px] space-y-0.5">
              {selectedMalles.length > 0 ? (
                selectedMalles.map((malle, idx) => (
                  <div key={idx}>[ X ] 🧰 {malle}</div>
                ))
              ) : (
                <div className="italic text-neutral-500">[ ] {t('eventRoadbookUi.noKitRequiredPrint')}</div>
              )}
            </div>
          </div>

          {event.tenueRequise && (
            <div className="border border-black p-2 rounded">
              <h2 className="text-[10px] font-black uppercase border-b border-black pb-1 mb-1">
                👕 {t('eventRoadbookUi.dressCodePrintTitle')}
              </h2>
              <div className="text-[9.5px] font-bold text-neutral-800">{event.tenueRequise}</div>
            </div>
          )}
        </div>
      </div>

      {(commissions.length > 0 || (event.volunteerShifts && event.volunteerShifts.length > 0) || (event.publicCommissionShifts && event.publicCommissionShifts.length > 0)) && (
        <>
          <RoadbookCommissionsPrintSection event={event} commissions={commissions} allUsers={allUsers} />
          <RoadbookVolunteersPrintSheet event={event} commissions={commissions} allUsers={allUsers} acceptedApplications={acceptedApplications} isManagerOrReferent={isManagerOrReferent} isPrintMode={true} />
        </>
      )}
      <div className="border-t border-neutral-400 mt-3 pt-1 text-center text-[8px] text-neutral-500 flex justify-between">
        <span>
          {t('eventRoadbookUi.printFooterGenerated', {
            title: t('agenda.roadbookTitle'),
            date: new Date().toLocaleDateString(intlLocale)
          })}
        </span>
        <span>{t('eventRoadbookUi.printFooterInternalDoc')}</span>
      </div>
    </div>
  );
}
