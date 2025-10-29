# Test Email Examples

## Test Sidebar Features

The application now includes a test sidebar on the left side of the screen with three quick-load test emails:

### Low Risk Email
- **Sender**: notifications@company.com
- **Subject**: Your monthly newsletter
- **Content**: Standard newsletter content
- **Links**: None
- **Expected Result**: Low risk detection

### Medium Risk Email
- **Sender**: security@paypa1.com (typosquatting)
- **Subject**: Urgent: Verify your account
- **Content**: Urgency tactics, suspicious link
- **Links**: http://paypa1-verify.com/account
- **Expected Result**: Medium risk detection

### High Risk Email
- **Sender**: admin@your-bank-security.tk (suspicious TLD)
- **Subject**: URGENT: Account suspended - immediate action required
- **Content**: Multiple phishing indicators including:
  - Urgency and threats
  - Suspicious keywords
  - Wire transfer request
  - Shortened URLs
- **Links**: http://bit.ly/3xY9zK1, http://secure-bank-verify.tk/login
- **Expected Result**: High risk detection

## How to Use

1. Click any of the colored buttons on the left sidebar (or bottom on mobile)
2. The form will automatically populate with the test email
3. Click "ANALYZE EMAIL" to see the detection results
4. Use these to verify the phishing detection is working correctly

## Customization

You can add your own test emails by modifying the `loadTestEmail()` method in `script.js` (around line 1070).

Add new test cases to the `testEmails` object following this format:

```javascript
yourtest: {
    sender: 'email@example.com',
    subject: 'Subject line',
    body: 'Email body content...',
    links: 'http://example.com/link1, http://example.com/link2'
}
```

Then add a new button in `index.html` with `data-risk="yourtest"`.
