

const env = {

  ENV:
    import.meta.env.VITE_ENV ||

    "development",

  AGENT_API_URL:
    import.meta.env.VITE_AGENT_API_URL ||

    "https://cbinitin-002-site3.gtempurl.com/api",

  USER_API_URL:
    import.meta.env.VITE_USER_API_URL ||

    "https://cbinitin-002-site3.gtempurl.com/api",

  DIGITAL_API_URL:
    import.meta.env.VITE_DIGITAL_API_URL ||

    "https://cbinitin-002-site3.gtempurl.com/api",

  MEDIA_BASE_URL:
    import.meta.env.VITE_MEDIA_BASE_URL ||

    "https://cbinitin-002-site3.gtempurl.com",

  RAZORPAY_KEY_ID:
    import.meta.env.VITE_RAZORPAY_KEY_ID || "",
};

export default env;
