import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env';

export const generateQRCodeFile = async (assetId: string, assetTag: string): Promise<string> => {
  const uploadDir = path.resolve(env.UPLOAD_DIR);
  const qrDir = path.join(uploadDir, 'qrcodes');
  
  if (!fs.existsSync(qrDir)) {
    fs.mkdirSync(qrDir, { recursive: true });
  }

  const fileName = `${assetTag}-${assetId}.png`;
  const filePath = path.join(qrDir, fileName);

  // Payload format: JSON or URL
  const payload = JSON.stringify({
    system: 'AssetFlow',
    assetId,
    tag: assetTag
  });

  await QRCode.toFile(filePath, payload, {
    color: {
      dark: '#1e293b', // Sleek dark slate
      light: '#ffffff' // White background
    },
    width: 300
  });

  // Return the relative URL path to be stored in the DB
  return `/uploads/qrcodes/${fileName}`;
};
