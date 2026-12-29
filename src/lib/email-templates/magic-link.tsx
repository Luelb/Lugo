import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({
  siteName,
  confirmationUrl,
}: MagicLinkEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your login link for {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', color: '#382820', margin: '0 0 36px' }}>lugo</Text>
        <Heading style={h1}>Your login link</Heading>
        <Text style={text}>
          Click the button below to log in to {siteName}. This link will expire
          shortly.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Log In
        </Button>
        <Text style={footer}>
          If you didn't request this link, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default MagicLinkEmail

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
