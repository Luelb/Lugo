import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from '@react-email/components'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({
  siteName,
  siteUrl,
  confirmationUrl,
}: InviteEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>You've been invited to join {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', color: '#382820', margin: '0 0 36px' }}>lugo</Text>
        <Heading style={h1}>You've been invited</Heading>
        <Text style={text}>
          You've been invited to join{' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          . Click the button below to accept the invitation and create your
          account.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Accept Invitation
        </Button>
        <Text style={footer}>
          If you weren't expecting this invitation, you can safely ignore this
          email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Rethink Sans, Arial, sans-serif' }
const container = { padding: '40px 28px', maxWidth: '560px', backgroundColor: '#F4EBDD' }
const h1 = {
  fontSize: '36px',
  fontWeight: 500 as const,
  color: '#382820',
  margin: '0 0 20px',
}
const text = {
  fontSize: '16px',
  color: '#382820',
  lineHeight: '1.6',
  margin: '0 0 25px',
}
const link = { color: 'inherit', textDecoration: 'underline' }
const button = {
  backgroundColor: '#382820',
  color: '#ffffff',
  fontSize: '16px',
  border: '1px solid #382820',
  borderRadius: '999px',
  padding: '16px 28px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', color: '#6F594A', margin: '30px 0 0' }
