import { Body, Container, Head, Heading, Html, Link, Preview, Section, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';

function ContactConfirmation() {
  return <Html lang="en" dir="ltr"><Head /><Preview>We’ve received your message to Lugo Coffee.</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Rethink Sans, Arial, sans-serif', color: '#382820' }}>
      <Container style={{ maxWidth: '560px', padding: '40px 24px' }}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', margin: '0 0 32px' }}>lugo</Text>
        <Section style={{ backgroundColor: '#F4EBDD', padding: '32px' }}>
          <Heading style={{ fontSize: '36px', fontWeight: 500, letterSpacing: '-1.5px', lineHeight: '1.05', margin: '0 0 24px' }}>Your message is with us.</Heading>
          <Text style={{ fontSize: '16px', lineHeight: '1.6' }}>Thank you for contacting Lugo Coffee. We’ve received your message through our contact form.</Text>
          <Text style={{ fontSize: '16px', lineHeight: '1.6' }}>This is an automatic confirmation. Please don’t reply to this email; this sending address isn’t monitored.</Text>
        </Section>
        <Text style={{ fontSize: '14px', marginTop: '28px' }}><Link href="https://lugocoffee.com" style={{ color: '#382820' }}>lugocoffee.com</Link></Text>
      </Container>
    </Body>
  </Html>;
}

export const template = {
  component: ContactConfirmation,
  subject: 'We’ve received your message — Lugo Coffee',
  displayName: 'Contact confirmation',
  previewData: {},
} satisfies TemplateEntry;