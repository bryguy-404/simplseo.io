// Plain "show me how" steps for the website builders photographers use most.
// The owner's builder is free text from their profile, so it is matched by name.
// Menu names change over time; the steps stay short and name only stable places.

const BUILDERS = [
  { match: /squarespace/i, name: 'Squarespace',
    text: ['Log in to Squarespace and open this page.', 'Click Edit at the top of the page.', 'Click the text you want to change.'],
    link: ['Log in to Squarespace, open this page and click Edit.', 'Highlight the words that should become the link.', 'Click the link icon in the small toolbar and choose the page to link to.'],
    meta: ['Log in to Squarespace and open Pages.', 'Hover over this page and click the gear icon.', 'Open the SEO tab. The title and description shown in Google are there.'],
    publish: 'Click Save.' },
  { match: /wix/i, name: 'Wix',
    text: ['Open your site in the Wix editor and go to this page.', 'Click the text you want to change, then click Edit Text.'],
    link: ['Open your site in the Wix editor and go to this page.', 'Click the text, click Edit Text and highlight the words that should become the link.', 'Click the link icon and choose the page to link to.'],
    meta: ['Open your site in the Wix editor and open the Pages menu.', 'Click the three dots next to this page and choose SEO basics.', 'The title and description shown in Google are there.'],
    publish: 'Click Publish at the top right.' },
  { match: /showit/i, name: 'Showit',
    text: ['Open your site in Showit and pick this page on the left.', 'Double-click the text you want to change.'],
    link: ['Open your site in Showit and pick this page on the left.', 'Click the text or button that should be the link.', 'On the right, open Click Actions and choose the page to link to.'],
    meta: ['Open your site in Showit and click this page on the left.', 'On the right, open SEO Settings. The title and description shown in Google are there.', 'For a blog post, change these in WordPress instead.'],
    publish: 'Click Publish.' },
  { match: /pixieset/i, name: 'Pixieset',
    text: ['Log in to Pixieset, open Website and click Edit Site.', 'Go to this page and click the text you want to change.'],
    link: ['Log in to Pixieset, open Website and click Edit Site.', 'Go to this page and highlight the words that should become the link.', 'Click the link icon and choose the page to link to.'],
    meta: ['Log in to Pixieset, open Website and click Edit Site.', 'Open Pages, then open the settings for this page.', 'Open SEO. The title and description shown in Google are there.'],
    publish: 'Click Publish.' },
  { match: /wordpress|elementor|divi/i, name: 'WordPress',
    text: ['Log in to WordPress and open Pages.', 'Click Edit under this page. If your site uses a page builder such as Elementor, choose that edit button instead.', 'Click the text you want to change.'],
    link: ['Log in to WordPress, open Pages and click Edit under this page.', 'Highlight the words that should become the link.', 'Click the link button and search for the page to link to.'],
    meta: ['Log in to WordPress, open Pages and click Edit under this page.', 'Scroll to the box from your SEO plugin, such as Yoast or Rank Math.', 'The title and description shown in Google are there. With no SEO plugin, ask your web person to add one.'],
    publish: 'Click Update.' },
];

const GENERIC = { name: '',
  text: ['Open this page in your website editor.', 'Click the text you want to change.'],
  link: ['Open this page in your website editor.', 'Highlight the words that should become the link.', 'Use the link button and choose the page to link to.'],
  meta: ['Open this page’s settings in your website editor.', 'Look for a section called SEO. The title and description shown in Google are there.'],
  publish: 'Save and publish.' };

export function builderName(platform) {
  return BUILDERS.find(builder => builder.match.test(String(platform || '')))?.name || '';
}

// Returns { name, steps } for one task. `location` and `hasWording` come from the saved task.
export function builderSteps(platform, type, { location = '', hasWording = false } = {}) {
  const builder = BUILDERS.find(item => item.match.test(String(platform || ''))) || GENERIC;
  const kind = type === 'metadata' ? 'meta' : type === 'internal_link' ? 'link' : 'text';
  const steps = [...builder[kind]];
  if (kind === 'text' && location) steps.push(`Find this spot: ${location}.`);
  steps.push(`${hasWording ? 'Paste the new wording.' : 'Make the change.'} ${builder.publish}`);
  steps.push('Come back here and press “I published this edit”.');
  return { name: builder.name, steps };
}
