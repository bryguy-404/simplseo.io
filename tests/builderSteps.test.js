import { describe, expect, it } from 'vitest';
import { builderName, builderSteps } from '../app/lib/builderSteps';

describe('builder steps', () => {
  it('matches a builder from free text and falls back to generic steps', () => {
    expect(builderName('I use squarespace 7.1')).toBe('Squarespace');
    expect(builderName('ShowIt')).toBe('Showit');
    expect(builderName('Elementor')).toBe('WordPress');
    expect(builderName('GoDaddy')).toBe('');
    expect(builderSteps('', 'heading').name).toBe('');
    expect(builderSteps('GoDaddy', 'heading').steps[0]).toBe('Open this page in your website editor.');
  });
  it('gives different steps for text, links and titles, and always ends the same way', () => {
    const text = builderSteps('Wix', 'heading', { location: 'The big headline', hasWording: true });
    expect(text.steps).toContain('Find this spot: The big headline.');
    expect(text.steps.at(-2)).toBe('Paste the new wording. Click Publish at the top right.');
    expect(builderSteps('Wix', 'internal_link').steps.join(' ')).toContain('link icon');
    expect(builderSteps('Wix', 'metadata').steps.join(' ')).toContain('SEO basics');
    for (const platform of ['Squarespace', 'Wix', 'Showit', 'Pixieset', 'WordPress', ''])
      for (const type of ['heading', 'content', 'internal_link', 'metadata', 'technical'])
        expect(builderSteps(platform, type).steps.at(-1)).toBe('Come back here and press “I published this edit”.');
  });
});
