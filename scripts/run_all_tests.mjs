/**
 * Exécuteur Global de la Batterie Complète de Recette (Modules 1 à 8)
 * Valide l'ensemble des 250 assertions automatisées sur les profils Membre & Admin.
 */

import { execSync } from 'child_process';

const testScripts = [
  'scripts/test_module_1.mjs',
  'scripts/test_module_2.mjs',
  'scripts/test_module_3.mjs',
  'scripts/test_module_4.mjs',
  'scripts/test_module_5.mjs',
  'scripts/test_module_6.mjs',
  'scripts/test_module_7.mjs',
  'scripts/test_module_8.mjs',
  'scripts/test_gouvernance_pole.mjs',
  'scripts/test_break_glass.mjs',
  'scripts/test_automation_present_only.mjs',
  'scripts/test_costume_return_automation.mjs',
  'scripts/test_tag_audit_reverse_view.mjs',
  'scripts/test_view_simulator.mjs',
  'scripts/test_saas_multi_tenant_isolation.mjs',
  'scripts/test_saas_license_guard.mjs',
  'scripts/test_pupitre_instrument_rules.mjs',
  'scripts/test_event_qr_code_pipeline.mjs',
  'scripts/test_private_messages_recovery.mjs',
  'scripts/test_studio_lexique_integration.mjs',
  'scripts/test_studio_social_enrichment.mjs',
  'scripts/test_studio_social_unicode_workflow.mjs',
  'scripts/test_mestre_forum_rsvp_recovery.mjs',
  'scripts/test_expense_claims_season.mjs',
  'scripts/test_expense_claims_firestore_rules.mjs',
  'scripts/test_orders_reconciliation.mjs',
  'scripts/test_in_app_notifications.mjs',
  'scripts/test_treasurer_logistics_permissions.mjs',
  'scripts/test_sequencer_repertoire_unification.mjs',
  'scripts/test_annonces_publish_permissions.mjs',
  'scripts/test_tablature_formatter.mjs',
  'scripts/test_repertoire_culture_bridge.mjs',
  'scripts/test_react_hooks_imports.mjs',
  'scripts/test_agenda_translations.mjs',
  'scripts/test_sinais_do_mestre_aspiration.mjs',
  'scripts/test_season_cycles_config.mjs',
  'scripts/test_agenda_temporal_season_filtering.mjs',
  'scripts/test_treasury_secretariat_season_wiring.mjs',
  'scripts/test_repertoire_reactive_architecture.mjs',
  'scripts/test_repertoire_multi_culture.mjs',
  'scripts/test_forum_chat_attachments.mjs',
  'scripts/test_speed_trainer_aisance.mjs',
  'scripts/test_direct_practice_launcher.mjs',
  'scripts/test_reflex_game_engine.mjs',
  'scripts/test_conductor_game_engine.mjs',
  'scripts/test_repertoire_adherents_mission.mjs',
  'scripts/test_mission_vocabulaire_dedoublonnage_culture.mjs',
  'scripts/test_toada_mixed_line_lyrics.mjs',
  'scripts/test_song_card_lyrics_normalization.mjs',
  'scripts/test_repertoire_piece_signals.mjs',
  'scripts/test_repertoire_lyrics_and_culture_modals.mjs',
  'scripts/test_repertoire_video_levels_and_varal_gateway.mjs',
  'scripts/test_varal_ropes_visibility_and_toggle.mjs',
  'scripts/test_mestre_custom_categories_edition_and_sync.mjs',
  'scripts/test_event_rsvp_accordion_and_permissions.mjs',
  'scripts/test_instrument_icons_resolution.mjs',
  'scripts/test_mestre_orientation_custom_categories_robustness.mjs',
  'scripts/test_quiz_generator_focus_repertoire.mjs',
  'scripts/test_presence_counter_and_voice_dictation.mjs',
  'scripts/test_varal_reorganization_5_ropes.mjs',
  'scripts/test_espace_instruments_labels.mjs',
  'scripts/test_secretariat_4_tabs_and_forum_channels.mjs',
  'scripts/test_inventory_caution_attribution.mjs',
  'scripts/test_event_roadbook_mission.mjs',
  'scripts/test_carpool_crew_discussion_mission.mjs',
  'scripts/test_collective_kits_roadbook_mission.mjs',
  'scripts/test_simple_member_suite.mjs',
  'scripts/test_tab_ribbon_responsive.mjs',
  'scripts/test_event_commissions_engine.mjs',
  'scripts/test_event_commissions_bloc2.mjs',
  'scripts/test_trombinoscope_stamp_grid.mjs',
  'scripts/test_event_type_configs_accordion.mjs',
  'scripts/test_in_app_notifications_deletion.mjs',
  'scripts/test_repertoire_event_program_mission.mjs',
  'scripts/test_responsive_popups_clamping.mjs',
  'scripts/test_consolidation_config_mission.mjs',
  'scripts/test_commission_varal_gateway.mjs',
  'scripts/test_birthday_privacy.mjs',
  'scripts/test_card_height_and_tags.mjs',
  'scripts/test_cordel_confirm_modal.mjs',
  'scripts/test_dedup_and_secretariat_fix.mjs',
  'scripts/test_effective_tags_and_search_bar.mjs',
  'scripts/test_event_discussion_notifications.mjs',
  'scripts/test_fiche5_cordel_confirm_modal.mjs',
  'scripts/test_fiche6_trombinoscope.mjs',
  'scripts/test_helloasso_sync.mjs',
  'scripts/test_helloasso_cotisation_mapping.mjs',
  'scripts/test_levels_and_sementes.mjs',
  'scripts/test_mestre_pedagogical_roles.mjs',
  'scripts/test_read_receipt.mjs',
  'scripts/test_porte_voix_read_receipts.mjs',
  'scripts/test_search_input_padding.mjs',
  'scripts/test_stage_layout_mobile.mjs',
  'scripts/test_repertoire_selector_responsive.mjs',
  'scripts/test_treasury_i18n_mission.mjs',
  'scripts/test_atelier_quiz_i18n_mission.mjs',
  'scripts/test_propose_challenge_modal_i18n.mjs',
  'scripts/test_espace_adherent_i18n_mission.mjs',
  'scripts/test_governance_secretariat_i18n_mission.mjs',
  'scripts/test_treasury_final_lot_i18n_mission.mjs',
  'scripts/test_diffusion_secretariat_cerfa_reunions_i18n_mission.mjs',
  'scripts/test_secretariat_events_and_admin_export_i18n.mjs',
  'scripts/test_treasury_finitions_i18n.mjs',
  'scripts/test_logistics_i18n.mjs',
  'scripts/test_lutherie_i18n.mjs',
  'scripts/test_costumerie_i18n.mjs',
  'scripts/test_mestre_repertoire_i18n.mjs',
  'scripts/test_mestre_cockpit_i18n.mjs',
  'scripts/test_i18n_quiz_generator.mjs',
  'scripts/test_pedagogy_lot1_i18n.mjs',
  'scripts/test_pedagogy_lot2_i18n.mjs',
  'scripts/test_studio_lot1_i18n.mjs',
  'scripts/test_surgical_pedagogy_varal_i18n.mjs',
  'scripts/test_studio_lot2_i18n.mjs',
  'scripts/test_vitrine_admin_i18n.mjs',
  'scripts/test_vitrine_tab_compartmentalization.mjs',
  'scripts/test_pole_guides_double_view.mjs',
  'scripts/test_config_lot1_i18n.mjs',
  'scripts/test_config_lot2_i18n.mjs',
  'scripts/test_rsvp_deadline_interactivity.mjs',
  'scripts/test_forum_multi_polls.mjs',
  'scripts/test_repertoire_member_sidebar.mjs',
  'scripts/test_view_simulator_overflow_layout.mjs',
  'scripts/test_help_bubbles_click_only.mjs',
  'scripts/test_inscription_casting_trombinoscope.mjs',
  'scripts/deduplicate_helloasso_transactions.mjs',
  'scripts/test_helloasso_idempotence_and_treasury_ui.mjs',
  'scripts/test_helloasso_onboarding_payment_security.mjs',
  'scripts/test_forum_mobile_navigation_scroll.mjs',
  'scripts/test_commission_transversal_gateways.mjs',
  'scripts/test_commission_forum_open_thread.mjs',
  'scripts/test_event_forum_channel_wiring.mjs',
  'scripts/test_commission_jalons_notes_and_edit.mjs',
  'scripts/test_varal_rope_labels_and_project_ropes.mjs',
  'scripts/test_commission_modal_backdrop_and_enter_key.mjs',
  'scripts/test_use_hardware_back_safety.mjs',
  'scripts/test_forum_thread_context_bar.mjs',
  'scripts/test_dashboard_lcp_cls_optimization.mjs',
  'scripts/test_commission_varal_rich_content.mjs',
  'scripts/test_multi_universe_presets.mjs',
  'scripts/test_nomenclature_pupitres_multi_universe.mjs',
  'scripts/test_inventory_carpool_multi_universe.mjs',
  'scripts/test_share_utils.mjs',
  'scripts/test_invitation_dynamic_seal.mjs',
  'scripts/test_loader_neutral_fallback.mjs',
  'scripts/test_loader_combined_seal.mjs',
  'scripts/test_pwa_dynamic_manifest_and_title.mjs',
  'scripts/test_tooltip_styling_and_position.mjs',
  'scripts/test_casse_tete_attendance_pupitre_normalization.mjs',
  'scripts/test_report_auto_validation_and_fcm.mjs',
  'scripts/test_report_validators_college.mjs',
  'scripts/test_mobile_viewport_audit.mjs',
  'scripts/test_mestre_vocal_synthesis.mjs',
  'scripts/test_toada_measure_editor_and_serializer.mjs',
  'scripts/test_mission5_cadavre_dancador_overrides.mjs',
  'scripts/test_push_contract_and_diagnostics.mjs',
  'scripts/test_vitrine_url_resolution.mjs',
  'scripts/test_sidebar_header_and_seal.mjs',
  'scripts/test_default_colors_samambaia.mjs',
  'scripts/test_zero_samambaia_and_multitenant_guards.mjs',
  'scripts/test_vitrine_custom_domain_seo.mjs',
  'scripts/test_toada_adaptive_print_and_songbook.mjs',
  'scripts/test_toada_print_margins.mjs',
  'scripts/test_workshop_sanctuary_and_alfaia_badge.mjs',
  'scripts/test_volunteer_shifts_mission1.mjs',
  'scripts/test_volunteer_applications_mission2.mjs',
  'scripts/test_public_volunteer_page_mission3.mjs',
  'scripts/test_volunteer_dayof_and_cerfa_mission4.mjs',
  'scripts/test_volunteer_tab_synoptic_and_calendar.mjs',
  'scripts/test_anti_erasure_typing_stability.mjs',
  'scripts/test_resolve_official_toada_meta.mjs',
  'scripts/test_choral_score_syllabics_and_creator_mode.mjs',
  'scripts/test_vocal_tab4e_triplets.mjs',
  'scripts/test_event_ticket_date_stub.mjs',
  'scripts/test_lutherie_spec_organizador_bridge.mjs',
  'scripts/test_pwa_chunk_recovery_and_404_guard.mjs',
  'scripts/test_etape4_can_write_afinador.mjs',
  'scripts/test_etape5_lutherie_community_publish.mjs',
  'scripts/test_zap_day_separators.mjs',
  'scripts/test_lot1a_physical_inventory_contract.mjs',
  'scripts/test_lot2a_diapason_precision_and_badge.mjs',
  'scripts/test_lot4a_dancador_repertoire_bridge.mjs',
  'tests/test_phase_c_organizador_mostrador_guide_media_parity.mjs'
];

console.log("===============================================================");
console.log("🚀 LANCEMENT DE LA BATTERIE DE RECETTE COMPLÈTE (MODULES 1 À 8)");
console.log("===============================================================\n");

let passCount = 0;
let failCount = 0;
const failedScripts = [];

for (const script of testScripts) {
  try {
    console.log(`▶️ Exécution de ${script}...`);
    const output = execSync(`node ${script}`, { encoding: 'utf-8' });
    console.log(output);
    passCount += 1;
  } catch (error) {
    failCount += 1;
    failedScripts.push(script);
    console.error(`❌ Échec sur ${script} :`);
    console.error(error.stdout || error.stderr || error.message);
  }
}

console.log("===============================================================");
console.log(`📊 BILAN GLOBAL : ${passCount + failCount} exécutés | ${passCount} PASS | ${failCount} FAIL`);
if (failCount === 0) {
  console.log("🏆 FÉLICITATIONS : TOUS LES SCRIPTS SONT 100% VALIDÉS SANS ERREUR !");
  console.log("===============================================================");
  process.exit(0);
} else {
  console.error("❌ SCRIPTS EN ÉCHEC :");
  for (const failed of failedScripts) {
    console.error(`  - ${failed}`);
  }
  console.log("===============================================================");
  process.exit(1);
}
