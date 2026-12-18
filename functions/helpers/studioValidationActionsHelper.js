/**
 * Point d'entrée agrégé des actions serveur du circuit de validation pair-à-pair Studio Social.
 */

const { executeSaveStudioValidationConfig } = require("./studioValidationConfigActionHelper");
const { executeSubmitStudioValidation } = require("./studioValidationSubmitActionHelper");
const { executeReviewStudioValidation } = require("./studioValidationReviewActionHelper");

module.exports = {
  executeSaveStudioValidationConfig,
  executeSubmitStudioValidation,
  executeReviewStudioValidation
};
