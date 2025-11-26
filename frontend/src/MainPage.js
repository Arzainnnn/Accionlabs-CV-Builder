import { useState, useEffect } from "react";
import {
  Box,
  Button,
  Container,
  AppBar,
  Toolbar,
  Typography,
  Grid,
} from "@mui/material";
import { Download } from "@mui/icons-material";
import { ResumePreview, ResumeForm } from "./components";
import { useSnackbar } from "notistack";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterMoment } from "@mui/x-date-pickers/AdapterMoment";

// 🧩 Initial resume structure
const initialData = {
  personalInfo: {
    fullName: "",
    email: "",
    phone: "",
    linkedin: "",
    location: "",
    jobTitle: "",
    totalExperience: "",
  },
  summary: "",
  experience: [],
  education: [],
  skills: "",
  certifications: "",
  achievements: "",
};

export default function MainPage() {
  const [resumeData, setResumeData] = useState(initialData);
  const [isDownloading, setIsDownloading] = useState(false);
  const { enqueueSnackbar } = useSnackbar();

  // 🧠 Load + persist data in localStorage
  useEffect(() => {
    const saved = localStorage.getItem("resumeData");
    if (saved) setResumeData(JSON.parse(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem("resumeData", JSON.stringify(resumeData));
  }, [resumeData]);

  // 📄 PDF Generator
  const downloadPDF = async () => {
    const resumeElement = document.getElementById("resume-preview");

    if (!resumeElement) {
      enqueueSnackbar("Resume preview not found!", { variant: "error" });
      return;
    }

    // Convert all images inside resume to base64
    const convertImagesToBase64 = async (htmlString) => {
      const doc = new DOMParser().parseFromString(htmlString, "text/html");
      const images = doc.querySelectorAll("img");

      const loadAsBase64 = async (src) => {
        const response = await fetch(src);
        const blob = await response.blob();
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        });
      };

      for (let img of images) {
        const src = img.getAttribute("src");
        if (src) {
          try {
            img.setAttribute("src", await loadAsBase64(src));
          } catch {}
        }
      }
      return doc.body.innerHTML;
    };

    const resumeHTML = await convertImagesToBase64(resumeElement.outerHTML);

    // 💡 Extract ALL existing styles (MUI generates styles dynamically)
    const getAllStyles = () => {
      let styles = "";
      for (let sheet of document.styleSheets) {
        try {
          for (let rule of sheet.cssRules) {
            styles += rule.cssText;
          }
        } catch (e) {
          // Skip CORS-protected or inaccessible styles
          continue;
        }
      }

      return `<style>${styles}</style>`;
    };

    const allStyles = getAllStyles();

    // Now wrap everything inside a FULL HTML document
    const completeHTML = `
  <html>
    <head>
      <meta charset="UTF-8" />
      <style>
        @page {
          size: A4;
          margin: 8mm;
        }
        body {
          font-family: Arial, sans-serif;
        }
        /* Remove MUI shadows in PDF */
        * {
          box-shadow: none !important;
          -webkit-box-shadow: none !important;
        }
      </style>
      ${allStyles}
    </head>
    <body>${resumeHTML}</body>
  </html>
`;

    try {
      setIsDownloading(true);
      enqueueSnackbar("⏳ Generating PDF...", { variant: "info" });

      const response = await fetch("/api/generate-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ html: completeHTML }),
      });

      const pdfBlob = await response.blob();
      const url = window.URL.createObjectURL(pdfBlob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${
        resumeData.personalInfo.fullName?.replace(/\s+/g, "_") || "resume"
      }.pdf`;
      link.click();
      setIsDownloading(false);
      enqueueSnackbar("✅ PDF Downloaded!", { variant: "success" });
    } catch (err) {
      console.error("PDF Error:", err);
      enqueueSnackbar("❌ Failed to generate PDF", { variant: "error" });
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      {/* 🔹 Header */}
      <AppBar position="sticky" color="inherit" elevation={1}>
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <img
              src="/Accion-Labs-Color.png"
              height={50}
              width={50}
              alt="Logo"
            />
            <Box>
              <Typography variant="h6" fontWeight="bold">
                Accion Resume Builder
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Create professional resumes instantly
              </Typography>
            </Box>
          </Box>

          <Button
            onClick={downloadPDF}
            variant="contained"
            disabled={isDownloading}
            startIcon={<Download />}
          >
            {isDownloading ? "Generating..." : "Download PDF"}
          </Button>
        </Toolbar>
      </AppBar>

      {/* 🔹 Main Content */}
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Grid container spacing={3}>
          {/* Form Section */}
          <Grid item size={{ xs: 12, md: 6 }}>
            <Typography variant="h4" fontWeight="bold" gutterBottom>
              Fill Your Details
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
              Enter your information to see the live preview
            </Typography>
            <LocalizationProvider dateAdapter={AdapterMoment}>
              <ResumeForm data={resumeData} onChange={setResumeData} />
            </LocalizationProvider>
          </Grid>

          {/* Preview Section */}
          <Grid item size={{ xs: 12, md: 6 }}>
            <Box
              sx={{
                position: { lg: "sticky" },
                top: 88,
                height: "fit-content",
              }}
            >
              <Typography variant="h4" fontWeight="bold" gutterBottom>
                Live Preview
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                Your resume updates in real-time
              </Typography>
              <ResumePreview isDownloading={isDownloading} data={resumeData} />
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
