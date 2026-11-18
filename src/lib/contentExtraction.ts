import * as pdfjsLib from 'pdfjs-dist';
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

// Set up the worker for pdfjs
const pdfjsWorkerUrl = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
);
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl.href;

export async function extractTextFromPdf(file: File, onProgress?: (progress: number) => void): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf: PDFDocumentProxy = await getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;
  const textParts: string[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => (item as TextItem).str)
      .join(' ');
    textParts.push(`--- Page ${pageNum} ---\n${pageText}`);
    if (onProgress) {
      onProgress(pageNum / totalPages);
    }
  }

  await pdf.cleanup();
  return textParts.join('\n\n');
}

export async function extractTextFromImage(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const Tesseract = await import('tesseract.js');
  const { data } = await Tesseract.recognize(file, 'eng', {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(m.progress);
      }
    },
  });
  return data.text.trim();
}

export async function transcribeAudio(
  file: File,
  authToken: string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const formData = new FormData();
  formData.append('audio', file);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${supabaseUrl}/functions/v1/transcribe`);
    xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(e.loaded / e.total * 0.5);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          if (data.error) {
            reject(new Error(data.error));
          } else {
            if (onProgress) onProgress(1);
            resolve(data.transcript);
          }
        } catch {
          reject(new Error('Failed to parse transcription response'));
        }
      } else {
        try {
          const data = JSON.parse(xhr.responseText);
          reject(new Error(data.error || `Transcription failed (${xhr.status})`));
        } catch {
          reject(new Error(`Transcription failed (${xhr.status})`));
        }
      }
    };

    xhr.onerror = () => reject(new Error('Network error during transcription'));
    xhr.send(formData);
  });
}

export interface ExtractionResult {
  text: string;
  wordCount: number;
}

export type { TextItem };
