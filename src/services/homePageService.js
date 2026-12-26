import { digitalApi } from "./apiInstances";
import landingPageService from "./landingPageService";

const unwrap = (response) => response?.data ?? response;

const homePageService = {
  async getAllAdmin() {
    const response = await digitalApi.get("/HomePage/GetAllAdmin");
    return unwrap(response);
  },

  async configure(payload) {
    const response = await digitalApi.put("/HomePage/Configure", payload);
    return unwrap(response);
  },

  uploadMedia(file) {
    return landingPageService.uploadMedia(file);
  },
};

export default homePageService;
