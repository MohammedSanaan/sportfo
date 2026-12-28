// English strings for the app shell, public navigation, help and policy
// pages, reached as t("mobileModule.…"). In long texts a blank line starts a
// new paragraph and a line starting with "- " is a list item.
const mobileModule = {
  offlineNotice: "You're offline. Wait until you're connected before saving changes.",
  downloadFailed: "That file didn't open. Check your connection and try again.",
  downloadTooLarge: "That file is over 50 MB. Open SportFo in a browser to download it.",
  pushTitle: "Notifications on this phone",
  pushDescription: "Get an alert for messages, consent requests, application updates and event changes. Your choices below decide which ones.",
  pushDenied: "Your phone is blocking SportFo notifications. Allow them in your phone's settings, then try again.",
  pushFailed: "We couldn't change this just now. Check your connection and try again.",
  manifestDescription: "Your sporting profile, opportunities, events and messages in one place.",
  offlineTitle: "You're offline",
  offlineBody: "Connect to the internet to carry on. Anything you already saved is safe.",
  tryAgain: "Try again",
  error: {
    title: "This page didn't load",
    description: "Something went wrong on our side. Try again, or come back in a few minutes.",
    reference: "Reference for support: {digest}",
    home: "Go to the homepage",
  },
  notFound: {
    title: "We can't find that page",
    description: "The link may be old, or the page may have been removed.",
    explore: "See opportunities",
  },
  site: {
    navLabel: "Main navigation",
    workspace: "Workspace",
    jobs: "Jobs",
    services: "Services",
    organisations: "Organisations",
    people: "People",
    support: "Support",
    help: "Help centre",
    safeguarding: "Safeguarding",
  },
  policy: {
    draftTitle: "Draft for review",
    draftBody: "This text describes how SportFo works today. It has not been approved by a lawyer and is not final.",
    updated: "Last changed {date}",
    contents: "On this page",
    contactTitle: "Questions",
    contactBody: "Write to {email}.",
  },
  help: {
    title: "Help centre",
    description: "Short answers to common questions. If yours isn't here, write to us.",
    contactTitle: "Still need help?",
    contactBody: "Write to {email} with your SportFo ID and what you were trying to do. Never send a password or one-time code.",
    safetyTitle: "Worried about someone's safety?",
    safetyBody: "Read how to report it and who to call.",
    safetyLink: "Safeguarding and complaints",
    groups: {
      start: {
        title: "Getting started",
        account: {
          q: "How do I create an account?",
          a: "Choose Join SportFo, pick the role that fits you and enter your mobile number. We send a one-time code to confirm it. You can add another role later without a second account.",
        },
        id: {
          q: "What is a SportFo ID?",
          a: "A unique reference for your account. It helps people find the right person. It doesn't mean SportFo has checked or endorses you.",
        },
        language: {
          q: "Can I use SportFo in my language?",
          a: "Use the language menu at the top of the page. English, Hindi, Kannada, Tamil, Telugu and Malayalam are available. Some newer areas are in English only for now.",
        },
      },
      profile: {
        title: "Profile and verification",
        visibility: {
          q: "Who can see my profile?",
          a: "You decide in your profile settings. A junior's profile stays private unless a verified guardian agrees to show it.",
        },
        verification: {
          q: "What does Verified mean?",
          a: "A reviewer compared one claim, such as a result or a qualification, with the evidence provided. The badge says which claim was checked. It is not a recommendation.",
        },
        rejected: {
          q: "My verification was not accepted. What now?",
          a: "Open Verification in your workspace to read the reason. You can add better evidence and send it again.",
        },
      },
      family: {
        title: "Juniors and families",
        consent: {
          q: "What does a guardian need to do?",
          a: "Anyone under 18 needs a verified guardian. The guardian connects their account to the junior's, then agrees to each use separately, for example messaging, events or media. Without that consent the junior can't use those features.",
        },
        withdraw: {
          q: "Can a guardian change their mind?",
          a: "Yes. Open Family and consent in your workspace and withdraw the consent. It takes effect straight away for new activity.",
        },
      },
      take: {
        title: "Opportunities, jobs, events and services",
        apply: {
          q: "How do I follow an application?",
          a: "Open My applications in your workspace. You'll also get a notification when the organisation changes its status.",
        },
        organiser: {
          q: "Who runs the events and opportunities?",
          a: "The organisation named on the page. SportFo reviews listings before they are published, but the organisation is responsible for what it offers.",
        },
        payment: {
          q: "Do I pay on SportFo?",
          a: "Online payment isn't open yet. If a listing shows a fee, the page tells you what happens next. Don't pay someone who contacts you privately and claims to act for SportFo.",
        },
      },
      account: {
        title: "Your account and the app",
        data: {
          q: "How do I get a copy of my data or close my account?",
          a: "Open Settings in your workspace. You can download your data, or ask to deactivate or delete your account.",
        },
        report: {
          q: "How do I report a person, post or listing?",
          a: "Choose Report on the page and tell us what is wrong. Safety concerns are looked at first. The person you report isn't told who reported them.",
        },
        push: {
          q: "How do I turn on phone notifications?",
          a: "In the Android or iPhone app, open Settings, then Notifications, and turn on Notifications on this phone.",
        },
      },
    },
  },
  privacy: {
    title: "Privacy notice",
    description: "What SportFo keeps about you, why, who can see it and what you can do about it.",
    sections: {
      who: {
        title: "Who is responsible",
        body: "SportFo runs this service and decides how your information is used. The registered company name, address and data protection contact will be added here before launch.",
      },
      collect: {
        title: "What we keep",
        body: "- What you register with: name, mobile number, date of birth, place, sport and the details your role asks for.\n- What you add: photos, results, goals, documents, videos, posts and messages.\n- What you do here: applications, registrations, service requests, consents and reports.\n- What keeps the service secure: sign-in records and a log of sensitive actions, such as who opened a private document.\n\nWe ask for health information only where an event or service needs it. You choose whether to give it.",
      },
      why: {
        title: "Why we use it",
        body: "- To run your account and show your profile to the people you allow.\n- To pass your application, registration or request to the organisation or professional you chose.\n- To check claims you ask us to verify.\n- To keep people safe, investigate reports and prevent misuse.\n- To count overall use, so we know what works. These are daily totals that contain nothing about you.\n\nWe don't sell personal information and we don't show advertising.",
      },
      juniors: {
        title: "People under 18",
        body: "A junior's profile is private by default. A verified guardian has to agree to each use, and can withdraw that agreement at any time. Other members see a masked name until sharing is allowed.\n\nIf you believe a child is using SportFo without a guardian's knowledge, write to us.",
      },
      share: {
        title: "Who can see it",
        body: "- Other members, only as your visibility settings and a guardian's consent allow.\n- An organisation, professional or sponsor you apply to, register with or share a document with.\n- Reviewers and support staff who need it for their work. Access to private documents is recorded.\n- Companies that host the service, store files, send text messages and notifications, or answer questions you put to Coach, our AI guide. What you type to Coach is sent to an AI provider, so don't include private details.\n- Authorities, where the law requires it or a person is at risk.\n\nThe list of providers and the countries they use will be added here before launch.",
      },
      cookies: {
        title: "Cookies and storage on your device",
        body: "We use cookies to keep you signed in and to remember your language. Your browser also keeps small notes, such as an unfinished registration form, so you don't lose your work. There are no advertising or cross-site tracking cookies. If your browser asks sites not to track you, we leave you out of the daily totals too.",
      },
      keep: {
        title: "How long we keep it",
        body: "We keep your information while your account is open. When you ask us to delete the account we remove or anonymise it, except records we must keep for safety, disputes or the law. The exact periods are being decided and will be listed here.",
      },
      rights: {
        title: "What you can do",
        body: "- See and correct your information in your profile.\n- Download a copy, or ask to deactivate or delete your account, in Settings.\n- Withdraw a consent or stop sharing a document at any time.\n- Complain to us. If you aren't satisfied, you may complain to the data protection authority in your country.",
      },
      security: {
        title: "How we protect it",
        body: "Connections are encrypted. Every request for a record is checked against what you are allowed to see. Private documents open through links that stop working after a short time. No system is perfect, so tell us quickly if something looks wrong.",
      },
    },
  },
  terms: {
    title: "Terms of use",
    description: "The rules for using SportFo, in plain words.",
    sections: {
      about: {
        title: "About these terms",
        body: "By creating an account you agree to these terms and to the privacy notice. A guardian agrees on behalf of anyone under 18. The registered company details and the governing law will be added here before launch.",
      },
      account: {
        title: "Your account",
        body: "- Use your own details and keep them accurate.\n- One person, one account. You can hold several roles in it.\n- Keep your phone and one-time codes to yourself.\n- Act for an organisation only if it has authorised you.",
      },
      conduct: {
        title: "How to behave",
        body: "- Be respectful. No harassment, threats, discrimination or sexual content.\n- Never ask a junior to move a conversation off SportFo, or to keep something secret.\n- Don't post false results, documents or listings.\n- Don't share someone else's private information, or media of them without permission.\n- Don't collect member data in bulk or try to get around our safety controls.",
      },
      content: {
        title: "What you add",
        body: "What you add stays yours. You allow SportFo to store it and show it to the people your settings allow, for as long as it is on the service. Add only what you have the right to share.",
      },
      listings: {
        title: "Opportunities, jobs, events and services",
        body: "Listings come from the organisation or professional named on them, who is responsible for what they offer. SportFo checks listings before publishing them but is not the employer, organiser or provider, and can't promise selection, funding or a result.",
      },
      checks: {
        title: "Verification and assessments",
        body: "A verified badge means one claim was compared with evidence on a certain date. It is not an endorsement. Assessments and rankings are one person's view against stated criteria. They don't predict future performance, and you can challenge them.",
      },
      payments: {
        title: "Fees",
        body: "Creating an account and using the workspace is free at present. Online payment isn't open yet. Refund and cancellation terms will be published before any payment is taken.",
      },
      ending: {
        title: "Removing content and closing accounts",
        body: "We may remove content, limit features or suspend an account that breaks these terms or puts someone at risk. We tell you the reason unless that would harm someone, and you can ask for a review. You can ask to close your account at any time in Settings.",
      },
      liability: {
        title: "Our responsibility",
        body: "We work to keep SportFo available and accurate but can't promise it will never fail. The limits of our legal responsibility need a lawyer's wording and will be added here before launch. Nothing here removes rights the law gives you.",
      },
    },
  },
  safeguarding: {
    title: "Safeguarding and complaints",
    description: "How SportFo protects young people, how to report a concern and how to complain.",
    urgentTitle: "Is someone in danger now?",
    urgentBody: "Call for help first. In India, 112 reaches the emergency services and 1098 is Childline, the helpline for children. Both are free.",
    call112: "Call 112",
    call1098: "Call 1098",
    sections: {
      protect: {
        title: "How juniors are protected",
        body: "- Profiles of people under 18 are private by default.\n- A verified guardian must agree before a junior can message, join an event, apply, appear in talent search or be shown in media.\n- Only people with a real reason, such as an organiser the junior registered with, can start a conversation, and a guardian can see that it exists.\n- Phone numbers and email addresses are never shown to other members.\n- Scouts need approval before they can use talent search.",
      },
      report: {
        title: "Report a concern",
        body: "Choose Report on the profile, message, post or listing, and pick Safeguarding. Your report goes to the front of the queue. The person you report is not told who you are.\n\nIf you can't sign in, or the concern isn't about something on SportFo, write to {email}. Say what happened, when, and who is involved. Don't investigate it yourself, and keep any messages.",
      },
      next: {
        title: "What happens next",
        body: "- A trained reviewer reads the report. We may hide the content or pause an account while we look into it.\n- If a child may be at risk we may contact their guardian, the organisation's safeguarding lead or the authorities.\n- We record what was decided and why.\n\nThe named safeguarding lead and response times will be added here before launch.",
      },
      complain: {
        title: "Make a complaint",
        body: "If you disagree with a decision, such as a removed post, a refused verification or a suspended account, ask for a review from the page or notification that told you about it. Someone who did not make the first decision will look again.\n\nFor anything else write to {email} with \"Complaint\" in the subject and your SportFo ID. The grievance officer's name and reply times will be added here before launch.",
      },
      organisations: {
        title: "If you run an organisation",
        body: "- Name a person responsible for safeguarding.\n- Give coach and staff access only to people you have checked.\n- Remove people as soon as they leave.\n- Get a guardian's consent before sharing photos or results of a junior.",
      },
    },
  },
};

export default mobileModule;
