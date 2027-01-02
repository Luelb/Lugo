import { Body, Container, Head, Heading, Html, Link, Preview, Section, Text } from '@react-email/components';
import type { TemplateEntry } from './registry';

type Props = {
  orderNumber?: number; firstName?: string; items?: { text: string; total: string }[]; address?: string[];
  subtotal?: string; discount?: string | null; shipping?: string; total?: string;
};

const row = { display: 'flex', justifyContent: 'space-between', fontSize: '15px', lineHeight: '1.5', margin: '0 0 6px' } as const;

function OrderConfirmation({ orderNumber, firstName, items = [], address = [], subtotal, discount, shipping, total }: Props) {
  return <Html lang="en" dir="ltr"><Head /><Preview>{`Order #${orderNumber ?? ''} is confirmed. Thank you for choosing Lugo Coffee.`}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Rethink Sans, Arial, sans-serif', color: '#382820' }}>
      <Container style={{ maxWidth: '560px', padding: '40px 24px' }}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', margin: '0 0 32px' }}>lugo</Text>
        <Section style={{ backgroundColor: '#F4EBDD', padding: '32px' }}>
          <Heading style={{ fontSize: '36px', fontWeight: 500, letterSpacing: '-1.5px', lineHeight: '1.05', margin: '0 0 20px' }}>Thank you{firstName ? `, ${firstName}` : ''}.</Heading>
          <Text style={{ fontSize: '16px', lineHeight: '1.6', margin: '0 0 24px' }}>Your order #{orderNumber} is paid. We roast and pack every bag ourselves, and we’ll email you when it’s on its way.</Text>
          {items.map((item, i) => <Text key={i} style={row}><span>{item.text}</span><span>&nbsp;{item.total}</span></Text>)}
          <Text style={{ ...row, marginTop: '16px' }}><span>Subtotal</span><span>{subtotal}</span></Text>
          {discount && <Text style={row}><span>Discount</span><span>{discount}</span></Text>}
          <Text style={row}><span>Shipping</span><span>{shipping}</span></Text>
          <Text style={{ ...row, fontWeight: 700, fontSize: '17px', marginTop: '10px' }}><span>Total (tax included)</span><span>{total}</span></Text>
          <Text style={{ fontSize: '14px', lineHeight: '1.6', margin: '24px 0 0' }}><strong>Shipping to</strong><br />{address.map((line, i) => <span key={i}>{line}<br /></span>)}</Text>
        </Section>
        <Text style={{ fontSize: '14px', lineHeight: '1.6', marginTop: '28px' }}>Questions about your order? Write to us through <Link href="https://lugocoffee.com/contact" style={{ color: '#382820' }}>lugocoffee.com/contact</Link>. This sending address isn’t monitored.</Text>
      </Container>
    </Body>
  </Html>;
}

export const template = {
  component: OrderConfirmation,
  subject: (data: Record<string, any>) => `Your Lugo Coffee order #${data['orderNumber'] ?? ''} is confirmed`,
  displayName: 'Order confirmation',
  previewData: {
    orderNumber: 1001, firstName: 'Sam', items: [{ text: '1 × Lugo Dark Roast, 250 g / 8.8 oz, Whole roasted beans', total: '$14.99' }],
    address: ['Sam Bekele', '1 Main St', 'Alexandria, VA 22302'], subtotal: '$14.99', discount: null, shipping: '$7.95', total: '$22.94',
  },
} satisfies TemplateEntry;
