# 📷 Image Analysis Testing Guide

## How to Test OCR Functionality

### 1. **Test Setup**
```bash
# Server is already running at:
http://localhost:8000
```

### 2. **Testing Steps**

#### **A. Basic Image Upload Test**
1. Open the application in your browser
2. Fill in the email form with test data:
   - **Sender**: `test@jobstreet.com`
   - **Subject**: `Job Application Update`
   - **Body**: `Your application is being reviewed`
   - **Links**: `https://jobstreet.com/job-details`

3. **Upload a screenshot**:
   - Take a screenshot of any email or text document
   - Drag & drop the image into the upload area
   - Or click "Choose File" and select an image
   - Or press `Ctrl+V` to paste from clipboard

4. **Expected Results**:
   - ✅ Upload area shows "Preprocessing image..." then "Extracting text..."
   - ✅ Spinner animation appears during processing
   - ✅ Extracted text appears in the results section
   - ✅ Text content is analyzed for suspicious patterns

#### **B. OCR Accuracy Test**
1. Create a test image with this text:
   ```
   URGENT: Security Alert

   Your account password has been changed.
   Please verify your identity immediately.

   Click here to login: http://bit.ly/secure-login
   ```

2. Upload the image and analyze
3. **Expected Results**:
   - 🔴 High Risk due to: "URGENT", "Security Alert", "password", "verify", "login"
   - Issues marked with 📷 camera icon indicating OCR source
   - Extracted text visible in collapsible section

#### **C. Legitimate Content Test**
1. Create/Upload an image with legitimate job-related text:
   ```
   Job Application Received

   Thank you for applying to our Software Engineer position.
   We will review your application and contact you soon.

   Best regards,
   HR Team
   careers@jobstreet.com
   ```

2. **Expected Results**:
   - 🟢 Low Risk (legitimate domains are whitelisted)
   - Minimal issues detected despite security-related keywords
   - OCR results show clean extracted text

### 3. **Technical Features to Verify**

#### **Image Processing**
- ✅ Automatic contrast enhancement
- ✅ Grayscale conversion for better OCR
- ✅ Image resizing (max 1200x800 for performance)
- ✅ Format validation (PNG, JPG, JPEG)

#### **OCR Processing**
- ✅ Tesseract.js loads dynamically
- ✅ Multi-language support (English configured)
- ✅ Progress indicators during processing
- ✅ Error handling for failed OCR

#### **Integration**
- ✅ Extracted text analyzed with same algorithms as manual input
- ✅ OCR issues marked with 📷 icon
- ✅ Risk score includes OCR analysis
- ✅ Recommendations consider image content

### 4. **Performance Considerations**

#### **File Size Limits**
- Maximum: 5MB (configurable)
- Recommended: Under 2MB for faster processing

#### **Image Quality**
- High contrast text works best
- Clear, readable fonts recommended
- Avoid blurry or low-resolution images

#### **Processing Time**
- Small images (< 500KB): 2-5 seconds
- Medium images (1-2MB): 5-10 seconds
- Large images (3-5MB): 10-20 seconds

### 5. **Troubleshooting**

#### **Common Issues**
1. **OCR fails to load**
   - Check internet connection (Tesseract.js loads from CDN)
   - Verify browser supports Web Workers

2. **Poor text extraction**
   - Ensure image has good contrast
   - Try different image formats
   - Check if text is clearly readable

3. **Slow processing**
   - Reduce image size before upload
   - Close other browser tabs to free memory

#### **Browser Compatibility**
- ✅ Chrome 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Edge 90+

### 6. **Advanced Testing**

#### **Create Test Images**
You can create test images using:
- **Online tools**: Use any screenshot tool to capture text
- **Image editors**: Add text to blank images
- **Real emails**: Screenshot actual phishing or legitimate emails

#### **API Integration Testing**
1. Enable API config: Add `?admin=true` to URL
2. Configure VirusTotal API key
3. Test with suspicious URLs to see enhanced analysis

### 7. **Expected Output Examples**

#### **Phishing Email Screenshot**
```
Input: Image with text "URGENT: Account Suspended - Click to Verify"
Output:
🔴 HIGH RISK Score: 85/100
📷 URGENT: Account Suspended - Click to Verify
📷 Suspicious keywords found: urgent, account, verify
📷 Urgent/threatening language detected
```

#### **Legitimate Email Screenshot**
```
Input: Image with text "Job Application Received - Thank you"
Output:
🟢 LOW RISK Score: 15/100
📷 Known legitimate domain detected
📷 Context suggests legitimate content
```

The OCR functionality is now fully integrated and will significantly enhance the phishing detection capabilities by analyzing visual content in addition to manual text input!
