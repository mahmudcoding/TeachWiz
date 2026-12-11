// Locale keys for the catalog's fixed options (catalog-options.js), so listing cards show them in the
// chosen language. Several reuse the search filters' keys. No DOM here, so the tests can check that
// every option has a translation.
export const optionKeys = {
  provider: { tutor: 'option_tutor', learning_center: 'option_learning_center' },
  level: { beginner: 'filter_beginner', intermediate: 'filter_intermediate', advanced: 'filter_advanced', all_levels: 'option_all_levels' },
  language: { uz: 'option_language_uz', ru: 'option_language_ru', en: 'option_language_en' },
  mode: { in_person: 'filter_delivery_inperson', online: 'filter_delivery_online' },
  prep: { ielts: 'filter_ielts', sat: 'filter_sat', presidential_school: 'filter_presidential_school' },
};
