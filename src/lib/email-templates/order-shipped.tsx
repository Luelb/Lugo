import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';

type Props = {
  orderNumber?: number; firstName?: string; items?: string[]; address?: string[];
  carrier?: string | null; trackingNumber?: string | null; trackingUrl?: string | null;
};

function OrderShipped({ orderNumber, firstName, items = [], address = [], carrier, trackingNumber, trackingUrl }: Props) {
  return <Html lang="en" dir="ltr"><Head /><Preview>{`Order #${orderNumber ?? ''} is on its way.`}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Rethink Sans, Arial, sans-serif', color: '#382820' }}>
      <Container style={{ maxWidth: '560px', padding: '40px 24px' }}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', margin: '0 0 32px' }}>lugo</Text>
        <Section style={{ backgroundColor: '#F4EBDD', padding: '32px' }}>
          <Heading style={{ fontSize: '36px', fontWeight: 500, letterSpacing: '-1.5px', lineHeight: '1.05', margin: '0 0 20px' }}>Your coffee is on its way{firstName ? `, ${firstName}` : ''}.</Heading>
          <Text style={{ fontSize: '16px', lineHeight: '1.6', margin: '0 0 20px' }}>Order #{orderNumber} is packed and handed to {carrier || 'the carrier'}.{trackingNumber ? ' Tracking can take a day to show its first scan.' : ''}</Text>
          {trackingUrl && <Button href={trackingUrl} style={{ backgroundColor: '#382820', color: '#F4EBDD', padding: '14px 24px', borderRadius: '999px', fontSize: '15px', fontWeight: 600 }}>Track your package</Button>}
          {trackingNumber && <Text style={{ fontSize: '14px', lineHeight: '1.6', margin: '16px 0 0' }}>{carrier} tracking number: {trackingNumber}</Text>}
          {items.length > 0 && <Text style={{ fontSize: '15px', lineHeight: '1.6', margin: '24px 0 0' }}><strong>In the box</strong><br />{items.map((line, i) => <span key={i}>{line}<br /></span>)}</Text>}
          {address.length > 0 && <Text style={{ fontSize: '14px', lineHeight: '1.6', margin: '20px 0 0' }}><strong>Shipping to</strong><br />{address.map((line, i) => <span key={i}>{line}<br /></span>)}</Text>}
        </Section>
        <Text style={{ fontSize: '14px', lineHeight: '1.6', marginTop: '28px' }}>Questions about your order? Just reply to this email.</Text>
      </Container>
    </Body>
  </Html>;
}

export const template = {
  component: OrderShipped,
  subject: (data: Record<string, any>) => `Your Lugo Coffee order #${data['orderNumber'] ?? ''} is on its way`,
  displayName: 'Order shipped',
  previewData: {
    orderNumber: 1001, firstName: 'Sam', items: ['1 × Lugo Dark Roast, 250 g / 8.8 oz, Whole roasted beans'],
    address: ['Sam Bekele', '1 Main St', 'Alexandria, VA 22302'], carrier: 'USPS', trackingNumber: '9400100000000000000000',
    trackingUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000',
  },
} satisfies TemplateEntry;
