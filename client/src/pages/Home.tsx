import { useEffect } from 'react'

import { useAuth } from '../auth'

import { go, href } from '../router'

import {
  assets,
  APP_NAME,
  Leaf
} from '../brand'

import './welcome.css'


export default function Home() {

  const { member, farmer } = useAuth()


  /* Redirect existing logged-in users */

  useEffect(() => {

    if (member) {

      go('/dashboard')

    } else if (farmer) {

      go('/farmer')

    }

  }, [member, farmer])


  return (

    <div className="ifames-landing">


      {/* =============================================
          FULL-SCREEN AGRICULTURAL BACKGROUND
          ============================================= */}

      <img
        className="ifames-landing-bg"
        src={assets + 'welcome-field.jpg'}
        alt=""
        aria-hidden="true"
      />


      {/* =============================================
          CENTRED IVORY WELCOME CARD
          ============================================= */}

      <div className="ifames-landing-card">


        {/* =============================================
            ORIGINAL LEAF + IFAMES BRANDING
            ============================================= */}

        <header className="ifames-landing-heading">

          <h1
            style={{

              display: 'flex',

              alignItems: 'center',

              justifyContent: 'center',

              gap: 10,

              fontSize: '40px',

              fontWeight: 400,

              fontSynthesis: 'none'

            }}
          >

            {/* Original AgriSeva leaf icon */}

            <span
              style={{

                display: 'flex',

                flexShrink: 0

              }}
            >

              <Leaf size={44}/>

            </span>


            {/* IFAMES brand name */}

            <span>

              {APP_NAME}

            </span>

          </h1>


          {/* Shortened IFAMES full form */}

          <p>

            Integrated Farm &amp; Agri Management

            <br/>

            Enterprise Software

          </p>

        </header>


        {/* =============================================
            MOBILE AGRICULTURAL PHOTOGRAPH
            ============================================= */}

        <img
          className="ifames-landing-mobile-photo"
          src={assets + 'field.jpg'}
          alt="Agricultural fields"
        />


        {/* =============================================
            LOGIN AND REGISTRATION BUTTONS
            ============================================= */}

        <nav
          className="ifames-landing-actions"
          aria-label="Account access"
        >

          {/* Admin Login */}

          <a
            className="ifames-admin-login"
            href={href('/login')}
          >

            Admin Login

          </a>


          {/* Farmer Login */}

          <a
            className="ifames-farmer-login"
            href={href('/login/farmer')}
          >

            Farmer Login

          </a>


          {/* Register */}

          <a
            className="ifames-register"
            href={href('/register')}
          >

            Register

          </a>

        </nav>


        {/* =============================================
            POWERED BY SAVVYAN TECHNOLOGIES
            ============================================= */}

        <footer className="ifames-landing-sponsor">

          <span>

            Powered by

          </span>

          <img
            src={assets + 'savvyan-technologies.png'}
            alt="SAVVYAN TECHNOLOGIES"
          />

        </footer>

      </div>

    </div>

  )
}