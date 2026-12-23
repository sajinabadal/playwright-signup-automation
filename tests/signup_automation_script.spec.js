
import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';

test('Complete signup automation', async ({ page }) => {
  test.setTimeout(300000);

  // --------------------------------
  // GENERATE UNIQUE EMAIL AND PHONE
  // --------------------------------

  const uniqueId = Date.now().toString();

  const email = `demo${uniqueId}@mailinator.com`;
  const phone = `98${uniqueId.slice(-8)}`;
  const inbox = email.split('@')[0];

  console.log('Generated Email:', email);
  console.log('Generated Phone:', phone);

  // --------------------------------
  // 1. OPEN WEBSITE
  // --------------------------------

  await page.goto('https://authorized-partner.vercel.app/');

  const login = page.getByText('Login', { exact: true });

  await login.waitFor({
    state: 'visible',
    timeout: 15000
  });

  await login.click();

  await page.getByText("Don't Have An Account? Sign Up").click();

  await page.getByText('Sign Up', {
    exact: true
  }).last().click();

  // --------------------------------
  // 2. TERMS AND CONDITIONS
  // --------------------------------

  await page.getByRole('checkbox').check();

  await page.getByRole('button', {
    name: 'Continue'
  }).click();

  // --------------------------------
  // 3. PERSONAL INFORMATION
  // --------------------------------

  await page.getByRole('textbox', {
    name: 'First Name'
  }).fill('saj');

  await page.getByRole('textbox', {
    name: 'Last Name'
  }).fill('ina');

  await page.getByRole('textbox', {
    name: 'Email Address'
  }).fill(email);

  await page.getByRole('textbox', {
    name: 'Phone Number'
  }).fill(phone);

  await page.locator('input[name="password"]').fill('Password@123');

  await page.locator('input[name="confirmPassword"]').fill('Password@123');

  await page.getByRole('button', {
    name: 'Next'
  }).click();

  // --------------------------------
  // 4. OPEN MAILINATOR
  // --------------------------------

  const mailinatorPage = await page.context().newPage();

  await mailinatorPage.goto('https://www.mailinator.com/');

  const inboxTextbox = mailinatorPage.getByRole('textbox', {
    name: 'Enter public inbox'
  });

  await inboxTextbox.waitFor({
    state: 'visible',
    timeout: 15000
  });

  await inboxTextbox.fill(inbox);
  await inboxTextbox.press('Enter');

  await mailinatorPage.waitForLoadState('domcontentloaded');

  console.log('Mailinator inbox opened:', inbox);

  // --------------------------------
  // WAIT AND RETRY FOR OTP EMAIL
  // --------------------------------

  const otpEmail = mailinatorPage.getByText(
    /Signup Confirm OTP/i
  ).first();

  let emailFound = false;

  for (let i = 0; i < 12; i++) {

    console.log(`Checking OTP email... Attempt ${i + 1}/12`);

    try {
      await otpEmail.waitFor({
        state: 'visible',
        timeout: 5000
      });

      emailFound = true;

      console.log('OTP email received successfully.');

      break;

    } catch (error) {

      console.log('OTP email not visible yet.');

      if (i < 11) {
        await mailinatorPage.reload();

        await mailinatorPage.waitForLoadState('domcontentloaded');

        await mailinatorPage.waitForTimeout(2000);
      }
    }
  }

  if (!emailFound) {

    console.log('========== MAILINATOR INBOX CONTENT ==========');

    console.log(await mailinatorPage.locator('body').innerText());

    console.log('==============================================');

    throw new Error(
      `OTP email not received in Mailinator inbox: ${inbox}`
    );
  }

  await otpEmail.click();

  // --------------------------------
  // 5. READ AND EXTRACT OTP
  // --------------------------------

  await mailinatorPage.waitForTimeout(3000);

  await mailinatorPage.getByText('TEXT', {
    exact: true
  }).click();

  await mailinatorPage.waitForTimeout(3000);

  await mailinatorPage.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });

  await mailinatorPage.waitForTimeout(1000);

  const frameContents = await Promise.all(
    mailinatorPage.frames().map(async (frame) => {
      try {
        return await frame.locator('body').innerText();
      } catch {
        return '';
      }
    })
  );

  const emailText = frameContents.join('\n');

  console.log('========== MAILINATOR EMAIL CONTENT ==========');

  console.log(emailText);

  console.log('==============================================');

  const otpMatch =
    emailText.match(/Your otp for .*? is\s*(\d{6})/i) ||
    emailText.match(/(?:^|\D)(\d{6})(?!\d)/);

  if (!otpMatch) {
    throw new Error('OTP not found in Mailinator email.');
  }

  const otp = otpMatch[1];

  console.log('OTP extracted successfully.');

  // --------------------------------
  // 6. ENTER OTP AND VERIFY
  // --------------------------------

  await page.bringToFront();

  const otpInputs = page.locator(
    'input[autocomplete="one-time-code"]'
  );

  const otpInputCount = await otpInputs.count();

  console.log('OTP input count:', otpInputCount);

  if (otpInputCount === 1) {

    await otpInputs.first().fill(otp);

  } else if (otpInputCount === 6) {

    for (let i = 0; i < 6; i++) {
      await otpInputs.nth(i).fill(otp[i]);
    }

  } else {

    throw new Error(
      `Unexpected OTP input count: ${otpInputCount}`
    );
  }

  const verifyButton = page.getByRole('button', {
    name: 'Verify Code'
  });

  await expect(verifyButton).toBeEnabled({
    timeout: 15000
  });

  await verifyButton.click();

  // --------------------------------
  // 7. WAIT FOR AGENCY DETAILS
  // --------------------------------

  await page.waitForURL('**/register?step=details', {
    timeout: 15000
  });

  await expect(
    page.getByText('About your Agency', {
      exact: true
    })
  ).toBeVisible({
    timeout: 15000
  });

  console.log('OTP verification successful.');

  await page.screenshot({
    path: 'after-otp-verification.png',
    fullPage: true
  });

  // --------------------------------
  // 8. AGENCY DETAILS
  // --------------------------------

  const agencyTextboxes = page.getByRole('textbox');

  await expect(agencyTextboxes).toHaveCount(5);

  await agencyTextboxes.nth(0).fill('nepal');
  await agencyTextboxes.nth(1).fill('manager');
  await agencyTextboxes.nth(2).fill('demo1@mailinator.com');
  await agencyTextboxes.nth(3).fill('www.youtube.com');
  await agencyTextboxes.nth(4).fill('kathmandu');

  // Region of Operation

  const regionDropdown = page.getByRole('combobox').first();

  await regionDropdown.click();

  const australiaOption = page.getByRole('dialog').getByText(
    'Australia',
    { exact: true }
  );

  await expect(australiaOption).toBeVisible();

  await australiaOption.click();

  console.log('Region of Operation selected: Australia');

  // Agency Details Next

  const agencyNextButton = page.getByRole('button', {
    name: 'Next',
    exact: true
  });

  await expect(agencyNextButton).toBeEnabled();

  await agencyNextButton.click();

  console.log('Agency Details Next clicked.');

  // IMPORTANT: VERIFY THAT THE PAGE ACTUALLY CHANGED

  const professionalExperienceHeading = page.getByText(
    'Experience and Performance Metrics',
    { exact: true }
  );

  await expect(professionalExperienceHeading).toBeVisible({
    timeout: 20000
  });

  console.log('Professional Experience page loaded successfully.');

  await page.screenshot({
    path: 'professional-experience-page.png',
    fullPage: true
  });

  // --------------------------------
  // 9. PROFESSIONAL EXPERIENCE
  // --------------------------------

 
  // 1. YEARS OF EXPERIENCE

  console.log('Locating Years of Experience dropdown...');

  // Find the actual HTML select containing the 1 year option
  const experienceSelect = page.locator('select').filter({
    has: page.locator('option[value="1"]')
  });

  // Verify that exactly one matching select exists
  await expect(experienceSelect).toHaveCount(1, {
    timeout: 10000
  });

  // Select 1 year
  await experienceSelect.selectOption('1');

  // Verify selected value
  await expect(experienceSelect).toHaveValue('1');

  console.log('Selected Years of Experience: 1 year');


  // 2. NUMBER OF STUDENTS RECRUITED ANNUALLY

  const studentsInput = page.getByPlaceholder(
    'Enter an approximate number.'
  );

  await expect(studentsInput).toBeVisible();

  await studentsInput.fill('100');

  console.log('Students Recruited Annually: 100');

  // 3. FOCUS AREA

  const focusAreaInput = page.getByPlaceholder(
    'E.g., Undergraduate admissions to Canada.'
  );

  await expect(focusAreaInput).toBeVisible();

  await focusAreaInput.fill('undergraduate');

  console.log('Focus Area: undergraduate');

  // 4. SUCCESS METRICS

  const successMetricsInput = page.getByPlaceholder(
    'E.g., 90%'
  );

  await expect(successMetricsInput).toBeVisible();

  await successMetricsInput.fill('100');

  console.log('Success Metrics: 100');

  // 5. SERVICES PROVIDED - VISA PROCESSING

  const visaProcessingCheckbox = page.getByRole('checkbox', {
    name: /visa processing/i
  });

  await expect(visaProcessingCheckbox).toBeVisible();

  await visaProcessingCheckbox.check();

  console.log('Visa Processing selected.');

  // 6. VERIFY VALUES BEFORE NEXT

  await expect(studentsInput).toHaveValue('100');

  await expect(focusAreaInput).toHaveValue('undergraduate');

  await expect(successMetricsInput).toHaveValue('100');

  await expect(visaProcessingCheckbox).toBeChecked();

  // 7. CLICK NEXT

  const experienceNextButton = page.getByRole('button', {
    name: 'Next',
    exact: true
  });

  await expect(experienceNextButton).toBeVisible();

  await expect(experienceNextButton).toBeEnabled();

  await experienceNextButton.click();

  console.log('Professional Experience Next clicked.');

 
  // --------------------------------
  // 10. BUSINESS DETAILS
  // --------------------------------

 // Business Details
console.log('Business Details page loaded.');

// Business Registration Number
await page.getByPlaceholder('Enter your registration number').fill('12345');

// Preferred Countries
const countriesDropdown = page.getByRole('combobox');

await countriesDropdown.click();

await page.getByText('Australia', { exact: true }).click();

console.log('Preferred Country selected: Australia');

// Preferred Institution Types
const collegesCheckbox = page.getByRole('checkbox').filter({
  has: page.locator('xpath=..').getByText('Colleges', { exact: true })
});

await collegesCheckbox.check();

console.log('Colleges selected.');

// Certification Details (Optional)
await page.getByPlaceholder(
  'E.g., ICEF Certified Education Agent'
).fill('ICEF Certified Education Agent');

// Submit
await page.getByRole('button', {
  name: 'Submit',
  exact: true
}).click();

console.log('Business Details submitted.');

  // --------------------------------
  // 11. UPLOAD DOCUMENTS
  // --------------------------------

const firstFilePath = path.resolve(
  process.env.USERPROFILE,
  'OneDrive',
  'Desktop',
  'Documents',
  'Screenshot 2026-12-23 154403.png'
);

const secondFilePath = path.resolve(
  process.env.USERPROFILE,
  'OneDrive',
  'Desktop',
  'Documents',
  'Screenshot 2026-12-23 160202.png'
);

// Verify both files exist
if (!fs.existsSync(firstFilePath)) {
  throw new Error(`First upload file not found: ${firstFilePath}`);
}

if (!fs.existsSync(secondFilePath)) {
  throw new Error(`Second upload file not found: ${secondFilePath}`);
}

// Locate both upload fields
const fileInputs = page.locator('input[type="file"]');

await expect(fileInputs).toHaveCount(2);

// Upload separate screenshots
await fileInputs.nth(0).setInputFiles(firstFilePath);
console.log('First document uploaded.');

await fileInputs.nth(1).setInputFiles(secondFilePath);
console.log('Second document uploaded.');

// Submit documents
await page.getByRole('button', {
  name: 'Submit',
  exact: true
}).click();

console.log('Documents submitted successfully.');


  // --------------------------------
  // 12. ADMIN NAVIGATION
  // --------------------------------

  await page.goto(
    'https://authorized-partner.vercel.app/admin'
  );

  await page.goto(
    'https://authorized-partner.vercel.app/admin/profile'
  );

  console.log('Signup automation completed.');

});
