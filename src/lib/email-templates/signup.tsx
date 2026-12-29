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

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
}: SignupEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Confirm your email for {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={{ fontSize: '42px', fontWeight: 700, letterSpacing: '-3px', color: '#382820', margin: '0 0 36px' }}>lugo</Text>
        <Heading style={h1}>Confirm your email</Heading>
        <Text style={text}>
          Thanks for signing up for{' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          !
        </Text>
        <Text style={text}>
          Please confirm your email address (
          <Link href={`mailto:${recipient}`} style={link}>
            {recipient}
          </Link>
          ) by clicking the button below:
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Verify Email
        </Button>
        <Text style={footer}>
          If you didn't create an account, you can safely ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default SignupEmail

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
