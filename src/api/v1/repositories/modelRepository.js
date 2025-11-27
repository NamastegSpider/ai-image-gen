import {
  generateFluxVariations,
  generateFluxReduxVariations,
  generateImageVariations,
  generateQwenImageEdit,
} from "#services/imageVariations.service.js";
import {
  generateImage,
  generateImageMulti,
  generateOmnigen2,
  generateMultiImageQwenEdit,
  generateGen4ImageTurbo,
  generateQwenMultiImageEditPlus,
} from "#services/replicate.service.js";
import {
  generateCompleteHistory,
  generateRemixHistory,
  generateVariationHistory,
  generateAnalyzeHistory,
} from "#services/history.service.js";

export const RemixRepository = {
  multi_image_kontext: generateImageMulti,
  "lucataco/omnigen2": generateOmnigen2,
  "lucataco/multi-image-qwen-edit": generateMultiImageQwenEdit,
  "runwayml/gen4-image-turbo": generateGen4ImageTurbo,
  "qwen/qwen-image-edit-plus": generateQwenMultiImageEditPlus,
  "controlnet-x-ip-adapter-realistic-vision-v5": generateImage,
};

export const VariationModelRepository = {
  openAI_DallE2: generateImageVariations,
  "flux-kontext-pro": generateFluxVariations,
  "flux-redux-dev": generateFluxReduxVariations,
  "qwen-image-edit": generateQwenImageEdit,
};

export const HistoryRepository = {
  all: generateCompleteHistory,
  remix: generateRemixHistory,
  variation: generateVariationHistory,
  analyze: generateAnalyzeHistory,
};
