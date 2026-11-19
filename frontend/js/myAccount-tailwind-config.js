tailwind.config = {
      darkMode: "class",
      theme: {
        extend: {
          colors: {
            "primary": "#a8372c",
            "primary-container": "#f26e5e",
            "on-primary": "#ffffff",
            "on-primary-container": "#650404",
            "secondary": "#29657c",
            "secondary-container": "#ace5ff",
            "on-secondary": "#ffffff",
            "on-secondary-container": "#2c687e",
            "surface": "#f1fcf8",
            "surface-dim": "#d1dcd9",
            "surface-bright": "#f1fcf8",
            "surface-container-lowest": "#ffffff",
            "surface-container-low": "#ebf6f2",
            "surface-container": "#e5f0ed",
            "surface-container-high": "#dfebe7",
            "surface-container-highest": "#dae5e1",
            "on-surface": "#131d1c",
            "on-surface-variant": "#58413e",
            "outline": "#8b716d",
            "outline-variant": "#dfbfbb",
            "error": "#ba1a1a",
            "error-container": "#ffdad6",
            "on-error": "#ffffff",
            "on-error-container": "#93000a",
            "dark-footer": "#121a17"
          },
          spacing: { "margin": "3rem", "margin-tablet": "2rem", "margin-mobile": "1rem", "gutter": "1.5rem", "gutter-mobile": "1rem", "space-xs": "0.25rem", "space-sm": "0.5rem", "space-md": "1rem", "space-lg": "1.5rem", "space-xl": "2.5rem" },
          borderRadius: { DEFAULT: "0.25rem", lg: "0.5rem", xl: "0.75rem", full: "9999px" },
          fontSize: { "label-sm": ["11px", { lineHeight: "16px", letterSpacing: "0.02em", fontWeight: "600" }], "label-md": ["13px", { lineHeight: "18px", letterSpacing: "0.01em", fontWeight: "600" }], "body-sm": ["13px", { lineHeight: "20px", fontWeight: "400" }], "body-md": ["15px", { lineHeight: "24px", fontWeight: "400" }], "body-lg": ["17px", { lineHeight: "28px", fontWeight: "400" }], "title-lg": ["19px", { lineHeight: "27px", fontWeight: "600" }], "title-md": ["16px", { lineHeight: "24px", fontWeight: "600" }], "headline-sm": ["21px", { lineHeight: "29px", fontWeight: "500" }], "headline-md": ["26px", { lineHeight: "34px", fontWeight: "600" }], "headline-lg": ["36px", { lineHeight: "46px", fontWeight: "600" }] },
          fontFamily: {
            "display": ["Playfair Display", "serif"],
            "headline-lg": ["Playfair Display", "serif"],
            "headline-md": ["Playfair Display", "serif"],
            "headline-sm": ["Playfair Display", "serif"],
            "body-lg": ["DM Sans", "sans-serif"],
            "body-md": ["DM Sans", "sans-serif"],
            "body-sm": ["DM Sans", "sans-serif"],
            "label-md": ["DM Sans", "sans-serif"],
            "label-sm": ["DM Sans", "sans-serif"],
            "title-lg": ["DM Sans", "sans-serif"],
            "title-md": ["DM Sans", "sans-serif"]
          }
        }
      }
    };
