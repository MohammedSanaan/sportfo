export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      academy_coach_profiles: {
        Row: {
          academy_coach_name: string | null
          academy_info_path: string | null
          age_groups_trained: string | null
          coach_certification: string | null
          created_at: string
          experience_level: string | null
          id: string
          id_proof_path: string | null
          location: string | null
          profile_photo_path: string | null
          registration_id: string | null
          sports_offered: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          academy_coach_name?: string | null
          academy_info_path?: string | null
          age_groups_trained?: string | null
          coach_certification?: string | null
          created_at?: string
          experience_level?: string | null
          id?: string
          id_proof_path?: string | null
          location?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          sports_offered?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          academy_coach_name?: string | null
          academy_info_path?: string | null
          age_groups_trained?: string | null
          coach_certification?: string | null
          created_at?: string
          experience_level?: string | null
          id?: string
          id_proof_path?: string | null
          location?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          sports_offered?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_coach_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      account_requests: {
        Row: {
          created_at: string
          details: string | null
          id: string
          kind: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          kind: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          kind?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          description: string | null
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          description?: string | null
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      application_disclosures: {
        Row: {
          application_id: string
          consented_at: string
          consented_by: string | null
          cover_note: string | null
          documents: Json
          fields: Json
        }
        Insert: {
          application_id: string
          consented_at?: string
          consented_by?: string | null
          cover_note?: string | null
          documents?: Json
          fields: Json
        }
        Update: {
          application_id?: string
          consented_at?: string
          consented_by?: string | null
          cover_note?: string | null
          documents?: Json
          fields?: Json
        }
        Relationships: [
          {
            foreignKeyName: "application_disclosures_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_events: {
        Row: {
          application_id: string
          by_applicant: boolean
          created_at: string
          from_status: string | null
          id: number
          interview_at: string | null
          note: string | null
          to_status: string
        }
        Insert: {
          application_id: string
          by_applicant?: boolean
          created_at?: string
          from_status?: string | null
          id?: never
          interview_at?: string | null
          note?: string | null
          to_status: string
        }
        Update: {
          application_id?: string
          by_applicant?: boolean
          created_at?: string
          from_status?: string | null
          id?: never
          interview_at?: string | null
          note?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_notes: {
        Row: {
          application_id: string
          author_id: string | null
          body: string
          created_at: string
          id: string
        }
        Insert: {
          application_id: string
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
        }
        Update: {
          application_id?: string
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          applicant_id: string
          created_at: string
          id: string
          interview_at: string | null
          interview_location: string | null
          is_junior: boolean
          kind: string
          org_id: string
          posting_id: string
          status: string
          updated_at: string
          viewed_at: string | null
        }
        Insert: {
          applicant_id: string
          created_at?: string
          id?: string
          interview_at?: string | null
          interview_location?: string | null
          is_junior?: boolean
          kind: string
          org_id: string
          posting_id: string
          status?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          applicant_id?: string
          created_at?: string
          id?: string
          interview_at?: string | null
          interview_location?: string | null
          is_junior?: boolean
          kind?: string
          org_id?: string
          posting_id?: string
          status?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_posting_id_fkey"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "postings"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_achievements: {
        Row: {
          achievement_date: string | null
          achievement_type: string | null
          achievement_type_other: string | null
          athlete_profile_id: string
          certificate_level: string | null
          created_at: string
          description: string | null
          document_path: string | null
          id: string
          issuing_organization: string | null
          issuing_organization_other: string | null
          medal_type: string | null
          title: string | null
          updated_at: string
          verification_status: string
        }
        Insert: {
          achievement_date?: string | null
          achievement_type?: string | null
          achievement_type_other?: string | null
          athlete_profile_id: string
          certificate_level?: string | null
          created_at?: string
          description?: string | null
          document_path?: string | null
          id?: string
          issuing_organization?: string | null
          issuing_organization_other?: string | null
          medal_type?: string | null
          title?: string | null
          updated_at?: string
          verification_status?: string
        }
        Update: {
          achievement_date?: string | null
          achievement_type?: string | null
          achievement_type_other?: string | null
          athlete_profile_id?: string
          certificate_level?: string | null
          created_at?: string
          description?: string | null
          document_path?: string | null
          id?: string
          issuing_organization?: string | null
          issuing_organization_other?: string | null
          medal_type?: string | null
          title?: string | null
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_achievements_athlete_profile_id_fkey"
            columns: ["athlete_profile_id"]
            isOneToOne: false
            referencedRelation: "athlete_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_profiles: {
        Row: {
          aadhaar_or_govt_id: string | null
          awards_recognition: string | null
          city: string | null
          club_academy: string | null
          coach_mentor: string | null
          country: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          emergency_contact: string | null
          employment_type: string | null
          facebook_url: string | null
          full_name: string | null
          gender: string | null
          id: string
          instagram_url: string | null
          is_public: boolean
          job_title: string | null
          mobile_number: string | null
          nationality: string | null
          organization: string | null
          other_url: string | null
          preferred_language: string | null
          profile_photo_path: string | null
          profile_status: string
          public_slug: string | null
          scholarship_recipient: boolean | null
          school_college: string | null
          shoe_size: string | null
          short_bio: string | null
          shorts_size: string | null
          state: string | null
          track_suit_size: string | null
          tshirt_size: string | null
          updated_at: string
          user_id: string
          years_experience: string | null
        }
        Insert: {
          aadhaar_or_govt_id?: string | null
          awards_recognition?: string | null
          city?: string | null
          club_academy?: string | null
          coach_mentor?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact?: string | null
          employment_type?: string | null
          facebook_url?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          instagram_url?: string | null
          is_public?: boolean
          job_title?: string | null
          mobile_number?: string | null
          nationality?: string | null
          organization?: string | null
          other_url?: string | null
          preferred_language?: string | null
          profile_photo_path?: string | null
          profile_status?: string
          public_slug?: string | null
          scholarship_recipient?: boolean | null
          school_college?: string | null
          shoe_size?: string | null
          short_bio?: string | null
          shorts_size?: string | null
          state?: string | null
          track_suit_size?: string | null
          tshirt_size?: string | null
          updated_at?: string
          user_id: string
          years_experience?: string | null
        }
        Update: {
          aadhaar_or_govt_id?: string | null
          awards_recognition?: string | null
          city?: string | null
          club_academy?: string | null
          coach_mentor?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact?: string | null
          employment_type?: string | null
          facebook_url?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          instagram_url?: string | null
          is_public?: boolean
          job_title?: string | null
          mobile_number?: string | null
          nationality?: string | null
          organization?: string | null
          other_url?: string | null
          preferred_language?: string | null
          profile_photo_path?: string | null
          profile_status?: string
          public_slug?: string | null
          scholarship_recipient?: boolean | null
          school_college?: string | null
          shoe_size?: string | null
          short_bio?: string | null
          shorts_size?: string | null
          state?: string | null
          track_suit_size?: string | null
          tshirt_size?: string | null
          updated_at?: string
          user_id?: string
          years_experience?: string | null
        }
        Relationships: []
      }
      athlete_sports: {
        Row: {
          athlete_profile_id: string
          competition_level: string | null
          competition_level_other: string | null
          created_at: string
          id: string
          parallel_track: string | null
          position_role: string | null
          primary_sport: string | null
          secondary_sports: string[] | null
          skill_level: string | null
          sport_category: string | null
          sport_discipline: string | null
          support_needed: string[] | null
          support_needed_other: string | null
          updated_at: string
        }
        Insert: {
          athlete_profile_id: string
          competition_level?: string | null
          competition_level_other?: string | null
          created_at?: string
          id?: string
          parallel_track?: string | null
          position_role?: string | null
          primary_sport?: string | null
          secondary_sports?: string[] | null
          skill_level?: string | null
          sport_category?: string | null
          sport_discipline?: string | null
          support_needed?: string[] | null
          support_needed_other?: string | null
          updated_at?: string
        }
        Update: {
          athlete_profile_id?: string
          competition_level?: string | null
          competition_level_other?: string | null
          created_at?: string
          id?: string
          parallel_track?: string | null
          position_role?: string | null
          primary_sport?: string | null
          secondary_sports?: string[] | null
          skill_level?: string | null
          sport_category?: string | null
          sport_discipline?: string | null
          support_needed?: string[] | null
          support_needed_other?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_sports_athlete_profile_id_fkey"
            columns: ["athlete_profile_id"]
            isOneToOne: false
            referencedRelation: "athlete_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          metadata: Json
          org_id: string | null
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          metadata?: Json
          org_id?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          metadata?: Json
          org_id?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      calendar_entries: {
        Row: {
          all_day: boolean
          created_at: string
          ends_at: string | null
          href: string | null
          id: string
          location: string | null
          notes: string | null
          source_id: string | null
          source_type: string
          starts_at: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          all_day?: boolean
          created_at?: string
          ends_at?: string | null
          href?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          source_id?: string | null
          source_type: string
          starts_at: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          all_day?: boolean
          created_at?: string
          ends_at?: string | null
          href?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          source_id?: string | null
          source_type?: string
          starts_at?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      consent_notices: {
        Row: {
          body: string
          language: string
          purpose: string
          title: string
          version: string
        }
        Insert: {
          body: string
          language?: string
          purpose: string
          title: string
          version: string
        }
        Update: {
          body?: string
          language?: string
          purpose?: string
          title?: string
          version?: string
        }
        Relationships: []
      }
      contact_grants: {
        Row: {
          context_id: string
          context_type: string
          created_at: string
          revoked_at: string | null
          title: string
          user_high: string
          user_low: string
        }
        Insert: {
          context_id: string
          context_type: string
          created_at?: string
          revoked_at?: string | null
          title: string
          user_high: string
          user_low: string
        }
        Update: {
          context_id?: string
          context_type?: string
          created_at?: string
          revoked_at?: string | null
          title?: string
          user_high?: string
          user_low?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          details: string | null
          entity_id: string
          entity_type: string
          id: string
          is_safeguarding: boolean | null
          priority: string
          reporter_id: string
          resolution: string | null
          resolved_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string
          details?: string | null
          entity_id: string
          entity_type: string
          id?: string
          is_safeguarding?: boolean | null
          priority?: string
          reporter_id: string
          resolution?: string | null
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          details?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          is_safeguarding?: boolean | null
          priority?: string
          reporter_id?: string
          resolution?: string | null
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_reads: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          context_id: string
          context_type: string
          created_at: string
          created_by: string | null
          id: string
          last_message_at: string
          locked_at: string | null
          member_high: string
          member_low: string
          title: string
        }
        Insert: {
          context_id: string
          context_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_message_at?: string
          locked_at?: string | null
          member_high: string
          member_low: string
          title: string
        }
        Update: {
          context_id?: string
          context_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          last_message_at?: string
          locked_at?: string | null
          member_high?: string
          member_low?: string
          title?: string
        }
        Relationships: []
      }
      creator_profiles: {
        Row: {
          content_type: string | null
          created_at: string
          full_name: string | null
          id: string
          location: string | null
          portfolio_link: string | null
          portfolio_path: string | null
          profile_photo_path: string | null
          registration_id: string | null
          social_media_handles: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          content_type?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          location?: string | null
          portfolio_link?: string | null
          portfolio_path?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          social_media_handles?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content_type?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          location?: string | null
          portfolio_link?: string | null
          portfolio_path?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          social_media_handles?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      date_of_birth_corrections: {
        Row: {
          created_at: string
          current_dob: string
          decided_at: string | null
          id: string
          reason: string
          requested_by: string
          requested_dob: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_dob: string
          decided_at?: string | null
          id?: string
          reason: string
          requested_by: string
          requested_dob: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_dob?: string
          decided_at?: string | null
          id?: string
          reason?: string
          requested_by?: string
          requested_dob?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      document_shares: {
        Row: {
          context: string
          created_at: string
          document_id: string
          expires_at: string | null
          grantee_org_id: string | null
          grantee_user_id: string | null
          id: string
          revoked_at: string | null
        }
        Insert: {
          context: string
          created_at?: string
          document_id: string
          expires_at?: string | null
          grantee_org_id?: string | null
          grantee_user_id?: string | null
          id?: string
          revoked_at?: string | null
        }
        Update: {
          context?: string
          created_at?: string
          document_id?: string
          expires_at?: string | null
          grantee_org_id?: string | null
          grantee_user_id?: string | null
          id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_shares_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "member_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_shares_grantee_org_id_fkey"
            columns: ["grantee_org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_announcements: {
        Row: {
          audience: string
          body: string
          category_id: string | null
          created_at: string
          event_id: string
          id: string
          recipients: number
          sent_by: string | null
          title: string
        }
        Insert: {
          audience?: string
          body: string
          category_id?: string | null
          created_at?: string
          event_id: string
          id?: string
          recipients?: number
          sent_by?: string | null
          title: string
        }
        Update: {
          audience?: string
          body?: string
          category_id?: string | null
          created_at?: string
          event_id?: string
          id?: string
          recipients?: number
          sent_by?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_announcements_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_announcements_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_categories: {
        Row: {
          capacity: number | null
          created_at: string
          discipline: string | null
          event_id: string
          fee_inr: number
          gender: string
          id: string
          max_age: number | null
          min_age: number | null
          name: string
          position: number
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          discipline?: string | null
          event_id: string
          fee_inr?: number
          gender?: string
          id?: string
          max_age?: number | null
          min_age?: number | null
          name: string
          position?: number
        }
        Update: {
          capacity?: number | null
          created_at?: string
          discipline?: string | null
          event_id?: string
          fee_inr?: number
          gender?: string
          id?: string
          max_age?: number | null
          min_age?: number | null
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_categories_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_private: {
        Row: {
          contact_user_id: string | null
          created_by: string | null
          event_id: string
          joining_details: string | null
          review_note: string | null
          updated_at: string
        }
        Insert: {
          contact_user_id?: string | null
          created_by?: string | null
          event_id: string
          joining_details?: string | null
          review_note?: string | null
          updated_at?: string
        }
        Update: {
          contact_user_id?: string | null
          created_by?: string | null
          event_id?: string
          joining_details?: string | null
          review_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_private_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          category_id: string
          checked_in_at: string | null
          checked_in_by: string | null
          created_at: string
          decision_note: string | null
          event_id: string
          fee_inr: number
          id: string
          note: string | null
          payment_method: string | null
          payment_note: string | null
          payment_recorded_at: string | null
          payment_recorded_by: string | null
          payment_status: string
          queued_at: string
          reference: string
          registered_by: string | null
          status: string
          terms_accepted_at: string
          terms_version: number
          updated_at: string
          user_id: string
        }
        Insert: {
          category_id: string
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          decision_note?: string | null
          event_id: string
          fee_inr?: number
          id?: string
          note?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_recorded_at?: string | null
          payment_recorded_by?: string | null
          payment_status?: string
          queued_at?: string
          reference?: string
          registered_by?: string | null
          status: string
          terms_accepted_at?: string
          terms_version: number
          updated_at?: string
          user_id: string
        }
        Update: {
          category_id?: string
          checked_in_at?: string | null
          checked_in_by?: string | null
          created_at?: string
          decision_note?: string | null
          event_id?: string
          fee_inr?: number
          id?: string
          note?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_recorded_at?: string | null
          payment_recorded_by?: string | null
          payment_status?: string
          queued_at?: string
          reference?: string
          registered_by?: string | null
          status?: string
          terms_accepted_at?: string
          terms_version?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_result_changes: {
        Row: {
          after: Json | null
          before: Json | null
          category_id: string
          changed_at: string
          changed_by: string | null
          id: number
          reason: string
          registration_id: string
        }
        Insert: {
          after?: Json | null
          before?: Json | null
          category_id: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          reason: string
          registration_id: string
        }
        Update: {
          after?: Json | null
          before?: Json | null
          category_id?: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          reason?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_result_changes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_result_changes_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_result_sheets: {
        Row: {
          category_id: string
          corrected_at: string | null
          created_at: string
          event_id: string
          published_at: string | null
          source: string
          source_detail: string | null
          status: string
          updated_at: string
          verification_status: string
        }
        Insert: {
          category_id: string
          corrected_at?: string | null
          created_at?: string
          event_id: string
          published_at?: string | null
          source: string
          source_detail?: string | null
          status?: string
          updated_at?: string
          verification_status?: string
        }
        Update: {
          category_id?: string
          corrected_at?: string | null
          created_at?: string
          event_id?: string
          published_at?: string | null
          source?: string
          source_detail?: string | null
          status?: string
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_result_sheets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: true
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_result_sheets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_results: {
        Row: {
          category_id: string
          created_at: string
          mark: string | null
          note: string | null
          outcome: string
          placement: number | null
          recorded_by: string | null
          registration_id: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          mark?: string | null
          note?: string | null
          outcome?: string
          placement?: number | null
          recorded_by?: string | null
          registration_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          mark?: string | null
          note?: string | null
          outcome?: string
          placement?: number | null
          recorded_by?: string | null
          registration_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_results_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_result_sheets"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "event_results_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_staff_profiles: {
        Row: {
          availability: string | null
          certification: string | null
          created_at: string
          experience_years: number | null
          full_name: string | null
          id: string
          id_proof_path: string | null
          location: string | null
          profile_photo_path: string | null
          registration_id: string | null
          role: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          availability?: string | null
          certification?: string | null
          created_at?: string
          experience_years?: number | null
          full_name?: string | null
          id?: string
          id_proof_path?: string | null
          location?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          role?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          availability?: string | null
          certification?: string | null
          created_at?: string
          experience_years?: number | null
          full_name?: string | null
          id?: string
          id_proof_path?: string | null
          location?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_staff_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          address: string | null
          approval_mode: string
          cancel_reason: string | null
          city: string | null
          created_at: string
          description: string | null
          eligibility: string | null
          ends_at: string
          id: string
          is_online: boolean
          org_id: string
          published_at: string | null
          registration_closes_at: string
          registration_opens_at: string | null
          rules: string | null
          slug: string
          sport: string
          starts_at: string
          state: string | null
          status: string
          summary: string | null
          terms: string | null
          terms_version: number
          title: string
          updated_at: string
          venue_name: string | null
          waitlist_enabled: boolean
        }
        Insert: {
          address?: string | null
          approval_mode?: string
          cancel_reason?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          eligibility?: string | null
          ends_at: string
          id?: string
          is_online?: boolean
          org_id: string
          published_at?: string | null
          registration_closes_at: string
          registration_opens_at?: string | null
          rules?: string | null
          slug: string
          sport: string
          starts_at: string
          state?: string | null
          status?: string
          summary?: string | null
          terms?: string | null
          terms_version?: number
          title: string
          updated_at?: string
          venue_name?: string | null
          waitlist_enabled?: boolean
        }
        Update: {
          address?: string | null
          approval_mode?: string
          cancel_reason?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          eligibility?: string | null
          ends_at?: string
          id?: string
          is_online?: boolean
          org_id?: string
          published_at?: string | null
          registration_closes_at?: string
          registration_opens_at?: string | null
          rules?: string | null
          slug?: string
          sport?: string
          starts_at?: string
          state?: string | null
          status?: string
          summary?: string | null
          terms?: string | null
          terms_version?: number
          title?: string
          updated_at?: string
          venue_name?: string | null
          waitlist_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_org_id: string | null
          followed_user_id: string | null
          follower_id: string
          id: string
        }
        Insert: {
          created_at?: string
          followed_org_id?: string | null
          followed_user_id?: string | null
          follower_id: string
          id?: string
        }
        Update: {
          created_at?: string
          followed_org_id?: string | null
          followed_user_id?: string | null
          follower_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_org_id_fkey"
            columns: ["followed_org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          category: string
          completed_at: string | null
          created_at: string
          details: string | null
          id: string
          progress: number
          status: string
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string
          completed_at?: string | null
          created_at?: string
          details?: string | null
          id?: string
          progress?: number
          status?: string
          target_date?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          completed_at?: string | null
          created_at?: string
          details?: string | null
          id?: string
          progress?: number
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      guardian_consents: {
        Row: {
          child_user_id: string
          created_at: string
          granted_at: string
          guardian_link_id: string
          id: string
          language: string
          method: string
          notice_version: string
          purpose: string
          scope: string | null
          status: string
          withdrawn_at: string | null
        }
        Insert: {
          child_user_id: string
          created_at?: string
          granted_at?: string
          guardian_link_id: string
          id?: string
          language?: string
          method?: string
          notice_version: string
          purpose: string
          scope?: string | null
          status?: string
          withdrawn_at?: string | null
        }
        Update: {
          child_user_id?: string
          created_at?: string
          granted_at?: string
          guardian_link_id?: string
          id?: string
          language?: string
          method?: string
          notice_version?: string
          purpose?: string
          scope?: string | null
          status?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guardian_consents_guardian_link_id_fkey"
            columns: ["guardian_link_id"]
            isOneToOne: false
            referencedRelation: "guardian_links"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_invites: {
        Row: {
          cancelled_at: string | null
          code_hash: string
          created_at: string
          created_by: string
          direction: string
          expires_at: string
          id: string
          relationship: string | null
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          cancelled_at?: string | null
          code_hash: string
          created_at?: string
          created_by: string
          direction: string
          expires_at: string
          id?: string
          relationship?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          cancelled_at?: string | null
          code_hash?: string
          created_at?: string
          created_by?: string
          direction?: string
          expires_at?: string
          id?: string
          relationship?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      guardian_links: {
        Row: {
          child_user_id: string
          created_at: string
          evidence_path: string | null
          guardian_user_id: string
          id: string
          relationship: string
          status: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          child_user_id: string
          created_at?: string
          evidence_path?: string | null
          guardian_user_id: string
          id?: string
          relationship: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          child_user_id?: string
          created_at?: string
          evidence_path?: string | null
          guardian_user_id?: string
          id?: string
          relationship?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      management_legal_profiles: {
        Row: {
          created_at: string
          experience_level: string | null
          full_name: string | null
          id: string
          id_proof_path: string | null
          license_number: string | null
          license_path: string | null
          location: string | null
          organization: string | null
          profile_photo_path: string | null
          registration_id: string | null
          role: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          experience_level?: string | null
          full_name?: string | null
          id?: string
          id_proof_path?: string | null
          license_number?: string | null
          license_path?: string | null
          location?: string | null
          organization?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          role?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          experience_level?: string | null
          full_name?: string | null
          id?: string
          id_proof_path?: string | null
          license_number?: string | null
          license_path?: string | null
          location?: string | null
          organization?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "management_legal_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      member_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      member_documents: {
        Row: {
          category: string
          created_at: string
          id: string
          mime_type: string
          path: string
          size_bytes: number
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          id?: string
          mime_type: string
          path: string
          size_bytes: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          mime_type?: string
          path?: string
          size_bytes?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      member_imports: {
        Row: {
          cohort_id: string | null
          cohort_name: string
          created_at: string
          duplicate_rows: number
          file_name: string
          file_sha256: string
          id: string
          imported_by: string | null
          imported_rows: number
          invalid_rows: number
          issues: Json
          org_id: string
          rolled_back_at: string | null
          rolled_back_by: string | null
          status: string
          total_rows: number
        }
        Insert: {
          cohort_id?: string | null
          cohort_name: string
          created_at?: string
          duplicate_rows?: number
          file_name: string
          file_sha256: string
          id?: string
          imported_by?: string | null
          imported_rows?: number
          invalid_rows?: number
          issues?: Json
          org_id: string
          rolled_back_at?: string | null
          rolled_back_by?: string | null
          status?: string
          total_rows: number
        }
        Update: {
          cohort_id?: string | null
          cohort_name?: string
          created_at?: string
          duplicate_rows?: number
          file_name?: string
          file_sha256?: string
          id?: string
          imported_by?: string | null
          imported_rows?: number
          invalid_rows?: number
          issues?: Json
          org_id?: string
          rolled_back_at?: string | null
          rolled_back_by?: string | null
          status?: string
          total_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "member_imports_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "org_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_imports_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      member_listings: {
        Row: {
          about: string | null
          city: string | null
          created_at: string
          headline: string
          hidden_reason: string | null
          is_listed: boolean
          registration_type: string
          slug: string
          sports: string[]
          state: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          about?: string | null
          city?: string | null
          created_at?: string
          headline: string
          hidden_reason?: string | null
          is_listed?: boolean
          registration_type: string
          slug: string
          sports?: string[]
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          about?: string | null
          city?: string | null
          created_at?: string
          headline?: string
          hidden_reason?: string | null
          is_listed?: boolean
          registration_type?: string
          slug?: string
          sports?: string[]
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      member_settings: {
        Row: {
          default_context: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          default_context?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          default_context?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      message_attachments: {
        Row: {
          document_id: string | null
          id: string
          message_id: string
          mime_type: string
          share_ids: string[]
          title: string
        }
        Insert: {
          document_id?: string | null
          id?: string
          message_id: string
          mime_type: string
          share_ids?: string[]
          title: string
        }
        Update: {
          document_id?: string | null
          id?: string
          message_id?: string
          mime_type?: string
          share_ids?: string[]
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "member_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          id: string
          sender_id: string | null
        }
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          id: string
          sender_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: string
          in_app: boolean
          push: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          category: string
          in_app?: boolean
          push?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          in_app?: boolean
          push?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          category: string
          created_at: string
          href: string | null
          id: string
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          category: string
          created_at?: string
          href?: string | null
          id?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          href?: string | null
          id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      org_cohort_staff: {
        Row: {
          assigned_by: string | null
          cohort_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          assigned_by?: string | null
          cohort_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          cohort_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_cohort_staff_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "org_cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      org_cohorts: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          org_id: string
          season: string | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          org_id: string
          season?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          org_id?: string
          season?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_cohorts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_members: {
        Row: {
          created_at: string
          invited_by: string | null
          org_id: string
          role: string
          status: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          invited_by?: string | null
          org_id: string
          role: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string | null
          org_id?: string
          role?: string
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_private: {
        Row: {
          address: string | null
          contact_email: string | null
          contact_phone: string | null
          org_id: string
          registration_number: string | null
          representative_name: string | null
          representative_role: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          org_id: string
          registration_number?: string | null
          representative_name?: string | null
          representative_role?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          org_id?: string
          registration_number?: string | null
          representative_name?: string | null
          representative_role?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_private_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_team_athletes: {
        Row: {
          created_at: string
          invited_by: string | null
          joined_at: string | null
          position: string | null
          status: string
          team_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          invited_by?: string | null
          joined_at?: string | null
          position?: string | null
          status?: string
          team_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          invited_by?: string | null
          joined_at?: string | null
          position?: string | null
          status?: string
          team_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_team_athletes_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "organisation_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_team_coaches: {
        Row: {
          assigned_by: string | null
          created_at: string
          team_id: string
          user_id: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string
          team_id: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_team_coaches_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "organisation_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_teams: {
        Row: {
          age_group: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_public: boolean
          name: string
          org_id: string
          sport: string
          status: string
          updated_at: string
        }
        Insert: {
          age_group?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          name: string
          org_id: string
          sport: string
          status?: string
          updated_at?: string
        }
        Update: {
          age_group?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          name?: string
          org_id?: string
          sport?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_teams_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          city: string | null
          country: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_public: boolean
          kind: string
          logo_path: string | null
          name: string
          slug: string
          sports: string[]
          state: string | null
          status: string
          tagline: string | null
          updated_at: string
          verification_status: string
          verified_at: string | null
          verified_until: string | null
          website: string | null
        }
        Insert: {
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          kind: string
          logo_path?: string | null
          name: string
          slug: string
          sports?: string[]
          state?: string | null
          status?: string
          tagline?: string | null
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_until?: string | null
          website?: string | null
        }
        Update: {
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          kind?: string
          logo_path?: string | null
          name?: string
          slug?: string
          sports?: string[]
          state?: string | null
          status?: string
          tagline?: string | null
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_until?: string | null
          website?: string | null
        }
        Relationships: []
      }
      performance_expert_profiles: {
        Row: {
          certificate_path: string | null
          certifications: string | null
          created_at: string
          experience_level: string | null
          expertise: string | null
          full_name: string | null
          id: string
          id_proof_path: string | null
          location: string | null
          profile_photo_path: string | null
          registration_id: string | null
          services_offered: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          certificate_path?: string | null
          certifications?: string | null
          created_at?: string
          experience_level?: string | null
          expertise?: string | null
          full_name?: string | null
          id?: string
          id_proof_path?: string | null
          location?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          services_offered?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          certificate_path?: string | null
          certifications?: string | null
          created_at?: string
          experience_level?: string | null
          expertise?: string | null
          full_name?: string | null
          id?: string
          id_proof_path?: string | null
          location?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          services_offered?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "performance_expert_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_roles: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string | null
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          post_id: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_images: {
        Row: {
          alt: string
          id: string
          path: string
          position: number
          post_id: string
        }
        Insert: {
          alt?: string
          id?: string
          path: string
          position?: number
          post_id: string
        }
        Update: {
          alt?: string
          id?: string
          path?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_images_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posting_alerts: {
        Row: {
          jobs: boolean
          opportunities: boolean
          sports: string[]
          state: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          jobs?: boolean
          opportunities?: boolean
          sports?: string[]
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          jobs?: boolean
          opportunities?: boolean
          sports?: string[]
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      posting_internal: {
        Row: {
          created_by: string | null
          notified_at: string | null
          notified_count: number
          posting_id: string
          review_note: string | null
          view_count: number
        }
        Insert: {
          created_by?: string | null
          notified_at?: string | null
          notified_count?: number
          posting_id: string
          review_note?: string | null
          view_count?: number
        }
        Update: {
          created_by?: string | null
          notified_at?: string | null
          notified_count?: number
          posting_id?: string
          review_note?: string | null
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "posting_internal_posting_id_fkey"
            columns: ["posting_id"]
            isOneToOne: true
            referencedRelation: "postings"
            referencedColumns: ["id"]
          },
        ]
      }
      posting_saves: {
        Row: {
          created_at: string
          posting_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          posting_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          posting_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "posting_saves_posting_id_fkey"
            columns: ["posting_id"]
            isOneToOne: false
            referencedRelation: "postings"
            referencedColumns: ["id"]
          },
        ]
      }
      postings: {
        Row: {
          city: string | null
          closed_at: string | null
          created_at: string
          deadline: string | null
          description: string | null
          employment_type: string | null
          ends_on: string | null
          external_url: string | null
          fee_amount: number
          gender: string
          id: string
          kind: string
          max_age: number | null
          method: string
          min_age: number | null
          min_experience: number | null
          mode: string
          openings: number | null
          org_id: string
          published_at: string | null
          requested_documents: string[]
          requirements: string | null
          salary_max: number | null
          salary_min: number | null
          salary_period: string | null
          slug: string
          sport: string | null
          starts_on: string | null
          state: string | null
          status: string
          support_details: string | null
          title: string
          type: string | null
          updated_at: string
          venue: string | null
        }
        Insert: {
          city?: string | null
          closed_at?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          employment_type?: string | null
          ends_on?: string | null
          external_url?: string | null
          fee_amount?: number
          gender?: string
          id?: string
          kind: string
          max_age?: number | null
          method?: string
          min_age?: number | null
          min_experience?: number | null
          mode?: string
          openings?: number | null
          org_id: string
          published_at?: string | null
          requested_documents?: string[]
          requirements?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: string | null
          slug: string
          sport?: string | null
          starts_on?: string | null
          state?: string | null
          status?: string
          support_details?: string | null
          title: string
          type?: string | null
          updated_at?: string
          venue?: string | null
        }
        Update: {
          city?: string | null
          closed_at?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          employment_type?: string | null
          ends_on?: string | null
          external_url?: string | null
          fee_amount?: number
          gender?: string
          id?: string
          kind?: string
          max_age?: number | null
          method?: string
          min_age?: number | null
          min_experience?: number | null
          mode?: string
          openings?: number | null
          org_id?: string
          published_at?: string | null
          requested_documents?: string[]
          requirements?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: string | null
          slug?: string
          sport?: string | null
          starts_on?: string | null
          state?: string | null
          status?: string
          support_details?: string | null
          title?: string
          type?: string | null
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "postings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          audience: string
          audience_org_id: string | null
          author_id: string | null
          body: string
          created_at: string
          id: string
          kind: string
          link_href: string | null
          link_title: string | null
          media_agreed: boolean
          org_id: string | null
          removed_reason: string | null
          source_id: string | null
          source_type: string | null
          status: string
          updated_at: string
        }
        Insert: {
          audience: string
          audience_org_id?: string | null
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string
          link_href?: string | null
          link_title?: string | null
          media_agreed?: boolean
          org_id?: string | null
          removed_reason?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          audience?: string
          audience_org_id?: string | null
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string
          link_href?: string | null
          link_title?: string | null
          media_agreed?: boolean
          org_id?: string | null
          removed_reason?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_audience_org_id_fkey"
            columns: ["audience_org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      provisional_claims: {
        Row: {
          cancelled_at: string | null
          code_hash: string
          created_at: string
          created_by: string | null
          expires_at: string
          failed_attempts: number
          id: string
          provisional_id: string
        }
        Insert: {
          cancelled_at?: string | null
          code_hash: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          failed_attempts?: number
          id?: string
          provisional_id: string
        }
        Update: {
          cancelled_at?: string | null
          code_hash?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          failed_attempts?: number
          id?: string
          provisional_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provisional_claims_provisional_id_fkey"
            columns: ["provisional_id"]
            isOneToOne: false
            referencedRelation: "provisional_members"
            referencedColumns: ["id"]
          },
        ]
      }
      provisional_members: {
        Row: {
          agreement_method: string | null
          assisted_reason: string | null
          city: string | null
          cohort_id: string
          created_at: string
          created_by: string | null
          date_of_birth: string
          email: string | null
          full_name: string
          gender: string | null
          guardian_claimed_at: string | null
          guardian_name: string | null
          guardian_phone: string | null
          guardian_relationship: string | null
          guardian_user_id: string | null
          id: string
          import_id: string | null
          left_at: string | null
          member_claimed_at: string | null
          member_user_id: string | null
          name_key: string | null
          org_id: string
          phone: string | null
          roll_number: string | null
          source: string
          sport: string | null
          state: string | null
          updated_at: string
        }
        Insert: {
          agreement_method?: string | null
          assisted_reason?: string | null
          city?: string | null
          cohort_id: string
          created_at?: string
          created_by?: string | null
          date_of_birth: string
          email?: string | null
          full_name: string
          gender?: string | null
          guardian_claimed_at?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          guardian_relationship?: string | null
          guardian_user_id?: string | null
          id?: string
          import_id?: string | null
          left_at?: string | null
          member_claimed_at?: string | null
          member_user_id?: string | null
          name_key?: string | null
          org_id: string
          phone?: string | null
          roll_number?: string | null
          source: string
          sport?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          agreement_method?: string | null
          assisted_reason?: string | null
          city?: string | null
          cohort_id?: string
          created_at?: string
          created_by?: string | null
          date_of_birth?: string
          email?: string | null
          full_name?: string
          gender?: string | null
          guardian_claimed_at?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          guardian_relationship?: string | null
          guardian_user_id?: string | null
          id?: string
          import_id?: string | null
          left_at?: string | null
          member_claimed_at?: string | null
          member_user_id?: string | null
          name_key?: string | null
          org_id?: string
          phone?: string | null
          roll_number?: string | null
          source?: string
          sport?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provisional_members_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "org_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provisional_members_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "member_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provisional_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      push_devices: {
        Row: {
          created_at: string
          last_seen: string
          platform: string
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          last_seen?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_seen?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      push_outbox: {
        Row: {
          attempts: number
          body: string | null
          category: string
          claimed_at: string | null
          created_at: string
          href: string
          id: number
          last_error: string | null
          notification_id: string
          sent_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          attempts?: number
          body?: string | null
          category: string
          claimed_at?: string | null
          created_at?: string
          href: string
          id?: never
          last_error?: string | null
          notification_id: string
          sent_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          attempts?: number
          body?: string | null
          category?: string
          claimed_at?: string | null
          created_at?: string
          href?: string
          id?: never
          last_error?: string | null
          notification_id?: string
          sent_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_outbox_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      registrations: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          profile_id: string
          registered_at: string | null
          registration_type: string
          sportfo_user_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          profile_id: string
          registered_at?: string | null
          registration_type: string
          sportfo_user_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          profile_id?: string
          registered_at?: string | null
          registration_type?: string
          sportfo_user_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "registrations_sportfo_user_id_fkey"
            columns: ["sportfo_user_id"]
            isOneToOne: false
            referencedRelation: "sportfo_users"
            referencedColumns: ["id"]
          },
        ]
      }
      review_queue: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          entity_id: string
          entity_type: string
          href: string | null
          id: string
          org_id: string | null
          reason: string | null
          status: string
          submitted_by: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          entity_id: string
          entity_type: string
          href?: string | null
          id?: string
          org_id?: string | null
          reason?: string | null
          status?: string
          submitted_by?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          entity_id?: string
          entity_type?: string
          href?: string | null
          id?: string
          org_id?: string | null
          reason?: string | null
          status?: string
          submitted_by?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_queue_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_availability: {
        Row: {
          end_time: string
          id: string
          listing_id: string
          start_time: string
          weekday: number
        }
        Insert: {
          end_time: string
          id?: string
          listing_id: string
          start_time: string
          weekday: number
        }
        Update: {
          end_time?: string
          id?: string
          listing_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_availability_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "service_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      service_credentials: {
        Row: {
          created_at: string
          id: string
          issued_year: number | null
          issuer: string
          qualification: string
          scope: string | null
          status: string
          updated_at: string
          user_id: string
          verified_until: string | null
          years_experience: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          issued_year?: number | null
          issuer: string
          qualification: string
          scope?: string | null
          status?: string
          updated_at?: string
          user_id: string
          verified_until?: string | null
          years_experience?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          issued_year?: number | null
          issuer?: string
          qualification?: string
          scope?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verified_until?: string | null
          years_experience?: number | null
        }
        Relationships: []
      }
      service_feedback: {
        Row: {
          author_id: string | null
          comment: string | null
          created_at: string
          id: string
          listing_id: string
          provider_id: string
          rating: number
          request_id: string
          status: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          listing_id: string
          provider_id: string
          rating: number
          request_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          listing_id?: string
          provider_id?: string
          rating?: number
          request_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_feedback_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "service_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_feedback_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      service_listings: {
        Row: {
          age_groups: string[]
          cancellation_terms: string
          category: string
          city: string | null
          created_at: string
          description: string
          duration_minutes: number
          id: string
          mode: string
          price_inr: number
          price_unit: string
          provider_id: string
          provider_name: string
          published_at: string | null
          refund_terms: string
          review_note: string | null
          scope: string
          slug: string
          sports: string[]
          state: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          age_groups: string[]
          cancellation_terms: string
          category: string
          city?: string | null
          created_at?: string
          description: string
          duration_minutes: number
          id?: string
          mode: string
          price_inr: number
          price_unit: string
          provider_id: string
          provider_name: string
          published_at?: string | null
          refund_terms: string
          review_note?: string | null
          scope: string
          slug: string
          sports?: string[]
          state?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          age_groups?: string[]
          cancellation_terms?: string
          category?: string
          city?: string | null
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: string
          mode?: string
          price_inr?: number
          price_unit?: string
          provider_id?: string
          provider_name?: string
          published_at?: string | null
          refund_terms?: string
          review_note?: string | null
          scope?: string
          slug?: string
          sports?: string[]
          state?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_request_events: {
        Row: {
          actor_side: string
          created_at: string
          id: number
          kind: string
          note: string | null
          request_id: string
          terms_version: number | null
        }
        Insert: {
          actor_side: string
          created_at?: string
          id?: never
          kind: string
          note?: string | null
          request_id: string
          terms_version?: number | null
        }
        Update: {
          actor_side?: string
          created_at?: string
          id?: never
          kind?: string
          note?: string | null
          request_id?: string
          terms_version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          accepted_version: number | null
          client_id: string
          completed_at: string | null
          contact_user_id: string | null
          created_at: string
          created_by: string | null
          disputed_at: string | null
          ends_at: string | null
          id: string
          kind: string
          listing_id: string
          listing_title: string
          message: string
          outcome: string | null
          preferred_start: string | null
          provider_id: string
          sport: string | null
          starts_at: string | null
          status: string
          terms_version: number
          updated_at: string
        }
        Insert: {
          accepted_version?: number | null
          client_id: string
          completed_at?: string | null
          contact_user_id?: string | null
          created_at?: string
          created_by?: string | null
          disputed_at?: string | null
          ends_at?: string | null
          id?: string
          kind: string
          listing_id: string
          listing_title: string
          message: string
          outcome?: string | null
          preferred_start?: string | null
          provider_id: string
          sport?: string | null
          starts_at?: string | null
          status?: string
          terms_version?: number
          updated_at?: string
        }
        Update: {
          accepted_version?: number | null
          client_id?: string
          completed_at?: string | null
          contact_user_id?: string | null
          created_at?: string
          created_by?: string | null
          disputed_at?: string | null
          ends_at?: string | null
          id?: string
          kind?: string
          listing_id?: string
          listing_title?: string
          message?: string
          outcome?: string | null
          preferred_start?: string | null
          provider_id?: string
          sport?: string | null
          starts_at?: string | null
          status?: string
          terms_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "service_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      service_terms: {
        Row: {
          accepted_by: string | null
          cancellation_terms: string
          created_at: string
          decided_at: string | null
          duration_minutes: number
          fee_inr: number
          mode: string
          refund_terms: string
          request_id: string
          scope: string
          starts_at: string
          status: string
          venue: string | null
          version: number
        }
        Insert: {
          accepted_by?: string | null
          cancellation_terms: string
          created_at?: string
          decided_at?: string | null
          duration_minutes: number
          fee_inr: number
          mode: string
          refund_terms: string
          request_id: string
          scope: string
          starts_at: string
          status?: string
          venue?: string | null
          version: number
        }
        Update: {
          accepted_by?: string | null
          cancellation_terms?: string
          created_at?: string
          decided_at?: string | null
          duration_minutes?: number
          fee_inr?: number
          mode?: string
          refund_terms?: string
          request_id?: string
          scope?: string
          starts_at?: string
          status?: string
          venue?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "service_terms_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      sponsor_profiles: {
        Row: {
          budget_range: string | null
          contact_person: string | null
          created_at: string
          id: string
          id_proof_path: string | null
          location: string | null
          organization_name: string | null
          profile_photo_path: string | null
          proposal_path: string | null
          registration_id: string | null
          sponsorship_interest: string[] | null
          sports_focus: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          budget_range?: string | null
          contact_person?: string | null
          created_at?: string
          id?: string
          id_proof_path?: string | null
          location?: string | null
          organization_name?: string | null
          profile_photo_path?: string | null
          proposal_path?: string | null
          registration_id?: string | null
          sponsorship_interest?: string[] | null
          sports_focus?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_range?: string | null
          contact_person?: string | null
          created_at?: string
          id?: string
          id_proof_path?: string | null
          location?: string | null
          organization_name?: string | null
          profile_photo_path?: string | null
          proposal_path?: string | null
          registration_id?: string | null
          sponsorship_interest?: string[] | null
          sports_focus?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sponsor_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      sportfo_users: {
        Row: {
          created_at: string
          id: string
          is_admin: boolean
          sportfo_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_admin?: boolean
          sportfo_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_admin?: boolean
          sportfo_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sporting_records: {
        Row: {
          created_at: string
          details: string | null
          ended_on: string | null
          id: string
          kind: string
          level: string | null
          location: string | null
          organisation: string | null
          result: string | null
          sport: string | null
          started_on: string
          title: string
          updated_at: string
          user_id: string
          verification_status: string
          visibility: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          ended_on?: string | null
          id?: string
          kind: string
          level?: string | null
          location?: string | null
          organisation?: string | null
          result?: string | null
          sport?: string | null
          started_on: string
          title: string
          updated_at?: string
          user_id: string
          verification_status?: string
          visibility?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          ended_on?: string | null
          id?: string
          kind?: string
          level?: string | null
          location?: string | null
          organisation?: string | null
          result?: string | null
          sport?: string | null
          started_on?: string
          title?: string
          updated_at?: string
          user_id?: string
          verification_status?: string
          visibility?: string
        }
        Relationships: []
      }
      support_applications: {
        Row: {
          amount_requested_inr: number
          applicant_id: string
          committed_inr: number
          consented_at: string
          created_at: string
          id: string
          need_category: string
          need_details: string | null
          need_id: string | null
          need_title: string
          org_id: string
          programme_id: string
          shared_age_group: string | null
          shared_sport: string | null
          shared_state: string | null
          status: string
          submitted_by: string | null
          updated_at: string
        }
        Insert: {
          amount_requested_inr: number
          applicant_id: string
          committed_inr?: number
          consented_at?: string
          created_at?: string
          id?: string
          need_category: string
          need_details?: string | null
          need_id?: string | null
          need_title: string
          org_id: string
          programme_id: string
          shared_age_group?: string | null
          shared_sport?: string | null
          shared_state?: string | null
          status?: string
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          amount_requested_inr?: number
          applicant_id?: string
          committed_inr?: number
          consented_at?: string
          created_at?: string
          id?: string
          need_category?: string
          need_details?: string | null
          need_id?: string | null
          need_title?: string
          org_id?: string
          programme_id?: string
          shared_age_group?: string | null
          shared_sport?: string | null
          shared_state?: string | null
          status?: string
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_applications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_applications_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "support_programmes"
            referencedColumns: ["id"]
          },
        ]
      }
      support_needs: {
        Row: {
          amount_inr: number | null
          category: string
          created_at: string
          details: string | null
          id: string
          status: string
          title: string
          updated_at: string
          user_id: string
          visibility: string
        }
        Insert: {
          amount_inr?: number | null
          category: string
          created_at?: string
          details?: string | null
          id?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
          visibility?: string
        }
        Update: {
          amount_inr?: number | null
          category?: string
          created_at?: string
          details?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: []
      }
      support_programmes: {
        Row: {
          budget_inr: number
          created_at: string
          created_by: string | null
          deadline: string
          description: string
          id: string
          max_age: number | null
          min_age: number | null
          need_categories: string[]
          org_id: string
          other_criteria: string | null
          per_person_cap_inr: number
          published_at: string | null
          review_note: string | null
          slug: string
          sports: string[]
          states: string[]
          status: string
          terms: string
          title: string
          updated_at: string
        }
        Insert: {
          budget_inr: number
          created_at?: string
          created_by?: string | null
          deadline: string
          description: string
          id?: string
          max_age?: number | null
          min_age?: number | null
          need_categories: string[]
          org_id: string
          other_criteria?: string | null
          per_person_cap_inr: number
          published_at?: string | null
          review_note?: string | null
          slug: string
          sports?: string[]
          states?: string[]
          status?: string
          terms: string
          title: string
          updated_at?: string
        }
        Update: {
          budget_inr?: number
          created_at?: string
          created_by?: string | null
          deadline?: string
          description?: string
          id?: string
          max_age?: number | null
          min_age?: number | null
          need_categories?: string[]
          org_id?: string
          other_criteria?: string | null
          per_person_cap_inr?: number
          published_at?: string | null
          review_note?: string | null
          slug?: string
          sports?: string[]
          states?: string[]
          status?: string
          terms?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_programmes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      support_record_documents: {
        Row: {
          document_id: string
          record_id: string
          title: string
        }
        Insert: {
          document_id: string
          record_id: string
          title: string
        }
        Update: {
          document_id?: string
          record_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_record_documents_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "member_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_record_documents_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "support_records"
            referencedColumns: ["id"]
          },
        ]
      }
      support_records: {
        Row: {
          amount_inr: number | null
          application_id: string
          created_at: string
          id: string
          note: string | null
          occurred_on: string
          side: string
          stage: string
        }
        Insert: {
          amount_inr?: number | null
          application_id: string
          created_at?: string
          id?: string
          note?: string | null
          occurred_on?: string
          side: string
          stage: string
        }
        Update: {
          amount_inr?: number | null
          application_id?: string
          created_at?: string
          id?: string
          note?: string | null
          occurred_on?: string
          side?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_records_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "support_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      support_sessions: {
        Row: {
          agent_id: string
          ended_at: string | null
          expires_at: string
          id: string
          member_id: string
          reason: string
          started_at: string
        }
        Insert: {
          agent_id: string
          ended_at?: string | null
          expires_at: string
          id?: string
          member_id: string
          reason: string
          started_at?: string
        }
        Update: {
          agent_id?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          member_id?: string
          reason?: string
          started_at?: string
        }
        Relationships: []
      }
      talent_access_applications: {
        Row: {
          created_at: string
          credentials: string
          experience: string
          id: string
          organisation_name: string | null
          role: string
          sports: string[]
          status: string
          updated_at: string
          user_id: string
          valid_until: string | null
        }
        Insert: {
          created_at?: string
          credentials: string
          experience: string
          id?: string
          organisation_name?: string | null
          role: string
          sports: string[]
          status?: string
          updated_at?: string
          user_id: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          credentials?: string
          experience?: string
          id?: string
          organisation_name?: string | null
          role?: string
          sports?: string[]
          status?: string
          updated_at?: string
          user_id?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      talent_analytics_profiles: {
        Row: {
          created_at: string
          experience_years: number | null
          full_name: string | null
          id: string
          location: string | null
          portfolio_report_path: string | null
          profile_photo_path: string | null
          registration_id: string | null
          role: string | null
          sports_specialization: string | null
          tools_used: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          experience_years?: number | null
          full_name?: string | null
          id?: string
          location?: string | null
          portfolio_report_path?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          role?: string | null
          sports_specialization?: string | null
          tools_used?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          experience_years?: number | null
          full_name?: string | null
          id?: string
          location?: string | null
          portfolio_report_path?: string | null
          profile_photo_path?: string | null
          registration_id?: string | null
          role?: string | null
          sports_specialization?: string | null
          tools_used?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_analytics_profiles_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_assessments: {
        Row: {
          amendment_reason: string | null
          amends_id: string | null
          assessed_on: string | null
          assessor_id: string | null
          assigned_by: string | null
          athlete_user_id: string
          conditions: string | null
          conflict_details: string | null
          conflict_review_note: string | null
          conflict_reviewed_by: string | null
          conflict_status: string
          context: string | null
          created_at: string
          due_on: string | null
          entry_id: string
          evidence: string | null
          id: string
          limitations: string | null
          observations: string | null
          org_id: string | null
          ratings: Json
          recommendation: string | null
          rubric_version_id: string
          sport: string
          status: string
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          amendment_reason?: string | null
          amends_id?: string | null
          assessed_on?: string | null
          assessor_id?: string | null
          assigned_by?: string | null
          athlete_user_id: string
          conditions?: string | null
          conflict_details?: string | null
          conflict_review_note?: string | null
          conflict_reviewed_by?: string | null
          conflict_status?: string
          context?: string | null
          created_at?: string
          due_on?: string | null
          entry_id: string
          evidence?: string | null
          id?: string
          limitations?: string | null
          observations?: string | null
          org_id?: string | null
          ratings?: Json
          recommendation?: string | null
          rubric_version_id: string
          sport: string
          status?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          amendment_reason?: string | null
          amends_id?: string | null
          assessed_on?: string | null
          assessor_id?: string | null
          assigned_by?: string | null
          athlete_user_id?: string
          conditions?: string | null
          conflict_details?: string | null
          conflict_review_note?: string | null
          conflict_reviewed_by?: string | null
          conflict_status?: string
          context?: string | null
          created_at?: string
          due_on?: string | null
          entry_id?: string
          evidence?: string | null
          id?: string
          limitations?: string | null
          observations?: string | null
          org_id?: string | null
          ratings?: Json
          recommendation?: string | null
          rubric_version_id?: string
          sport?: string
          status?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_assessments_amends_id_fkey"
            columns: ["amends_id"]
            isOneToOne: false
            referencedRelation: "talent_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_assessments_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "talent_pipeline_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_assessments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_assessments_rubric_version_id_fkey"
            columns: ["rubric_version_id"]
            isOneToOne: false
            referencedRelation: "talent_rubric_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_correction_requests: {
        Row: {
          assessment_id: string
          created_at: string
          id: string
          reason: string
          requested_by: string | null
          resolved_at: string | null
          resolved_by: string | null
          response: string | null
          status: string
        }
        Insert: {
          assessment_id: string
          created_at?: string
          id?: string
          reason: string
          requested_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          response?: string | null
          status?: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          id?: string
          reason?: string
          requested_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          response?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_correction_requests_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "talent_assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_development_plans: {
        Row: {
          agreed_at: string | null
          athlete_user_id: string
          coach_id: string
          created_at: string
          id: string
          org_id: string | null
          review_on: string | null
          sport: string
          status: string
          summary: string | null
          title: string
          updated_at: string
        }
        Insert: {
          agreed_at?: string | null
          athlete_user_id: string
          coach_id: string
          created_at?: string
          id?: string
          org_id?: string | null
          review_on?: string | null
          sport: string
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          agreed_at?: string | null
          athlete_user_id?: string
          coach_id?: string
          created_at?: string
          id?: string
          org_id?: string | null
          review_on?: string | null
          sport?: string
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_development_plans_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_discovery_settings: {
        Row: {
          availability: string[]
          available_from: string | null
          is_discoverable: boolean
          note: string | null
          show_assessments: boolean
          show_results: boolean
          show_videos: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          availability?: string[]
          available_from?: string | null
          is_discoverable?: boolean
          note?: string | null
          show_assessments?: boolean
          show_results?: boolean
          show_videos?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          availability?: string[]
          available_from?: string | null
          is_discoverable?: boolean
          note?: string | null
          show_assessments?: boolean
          show_results?: boolean
          show_videos?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      talent_invitations: {
        Row: {
          athlete_accepted_at: string | null
          athlete_user_id: string
          created_at: string
          entry_id: string
          guardian_approved_at: string | null
          guardian_id: string | null
          id: string
          invited_by: string | null
          message: string
          org_id: string | null
          outcome: string | null
          respond_by: string
          responded_at: string | null
          response_note: string | null
          sport: string
          status: string
          trial_at: string | null
          trial_location: string | null
          updated_at: string
        }
        Insert: {
          athlete_accepted_at?: string | null
          athlete_user_id: string
          created_at?: string
          entry_id: string
          guardian_approved_at?: string | null
          guardian_id?: string | null
          id?: string
          invited_by?: string | null
          message: string
          org_id?: string | null
          outcome?: string | null
          respond_by: string
          responded_at?: string | null
          response_note?: string | null
          sport: string
          status?: string
          trial_at?: string | null
          trial_location?: string | null
          updated_at?: string
        }
        Update: {
          athlete_accepted_at?: string | null
          athlete_user_id?: string
          created_at?: string
          entry_id?: string
          guardian_approved_at?: string | null
          guardian_id?: string | null
          id?: string
          invited_by?: string | null
          message?: string
          org_id?: string | null
          outcome?: string | null
          respond_by?: string
          responded_at?: string | null
          response_note?: string | null
          sport?: string
          status?: string
          trial_at?: string | null
          trial_location?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_invitations_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "talent_pipeline_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_invitations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_pipeline_entries: {
        Row: {
          athlete_user_id: string
          created_at: string
          created_by: string | null
          id: string
          org_id: string | null
          outcome: string | null
          purpose: string
          scout_id: string | null
          sport: string
          stage: string
          updated_at: string
        }
        Insert: {
          athlete_user_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          org_id?: string | null
          outcome?: string | null
          purpose: string
          scout_id?: string | null
          sport: string
          stage?: string
          updated_at?: string
        }
        Update: {
          athlete_user_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          org_id?: string | null
          outcome?: string | null
          purpose?: string
          scout_id?: string | null
          sport?: string
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_pipeline_entries_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_pipeline_events: {
        Row: {
          actor_id: string | null
          created_at: string
          entry_id: string
          from_stage: string | null
          id: number
          kind: string
          note: string | null
          to_stage: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          entry_id: string
          from_stage?: string | null
          id?: never
          kind: string
          note?: string | null
          to_stage?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entry_id?: string
          from_stage?: string | null
          id?: never
          kind?: string
          note?: string | null
          to_stage?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_pipeline_events_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "talent_pipeline_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_plan_milestones: {
        Row: {
          created_at: string
          created_by: string | null
          detail: string | null
          due_on: string | null
          id: string
          plan_id: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          detail?: string | null
          due_on?: string | null
          id?: string
          plan_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detail?: string | null
          due_on?: string | null
          id?: string
          plan_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_plan_milestones_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "talent_development_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_plan_reviews: {
        Row: {
          created_at: string
          id: string
          next_review_on: string | null
          note: string
          plan_id: string
          reviewer_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          next_review_on?: string | null
          note: string
          plan_id: string
          reviewer_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          next_review_on?: string | null
          note?: string
          plan_id?: string
          reviewer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_plan_reviews_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "talent_development_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_profile_views: {
        Row: {
          athlete_user_id: string
          created_at: string
          id: string
          org_id: string | null
          purpose: string
          viewer_id: string
        }
        Insert: {
          athlete_user_id: string
          created_at?: string
          id?: string
          org_id?: string | null
          purpose: string
          viewer_id: string
        }
        Update: {
          athlete_user_id?: string
          created_at?: string
          id?: string
          org_id?: string | null
          purpose?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_profile_views_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_rubric_versions: {
        Row: {
          created_at: string
          created_by: string | null
          criteria: Json
          id: string
          rubric_id: string
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          criteria: Json
          id?: string
          rubric_id: string
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          criteria?: Json
          id?: string
          rubric_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "talent_rubric_versions_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "talent_rubrics"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_rubrics: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          org_id: string | null
          owner_id: string | null
          sport: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          org_id?: string | null
          owner_id?: string | null
          sport: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          org_id?: string | null
          owner_id?: string | null
          sport?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_rubrics_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_searches: {
        Row: {
          created_at: string
          filters: Json
          id: number
          org_id: string | null
          purpose: string
          searcher_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: never
          org_id?: string | null
          purpose: string
          searcher_id: string
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: never
          org_id?: string | null
          purpose?: string
          searcher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_searches_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_video_observations: {
        Row: {
          at_seconds: number
          author_id: string
          created_at: string
          id: string
          note: string
          video_id: string
        }
        Insert: {
          at_seconds: number
          author_id: string
          created_at?: string
          id?: string
          note: string
          video_id: string
        }
        Update: {
          at_seconds?: number
          author_id?: string
          created_at?: string
          id?: string
          note?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_video_observations_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "talent_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_video_shares: {
        Row: {
          created_at: string
          grantee_org_id: string | null
          grantee_user_id: string | null
          id: string
          video_id: string
        }
        Insert: {
          created_at?: string
          grantee_org_id?: string | null
          grantee_user_id?: string | null
          id?: string
          video_id: string
        }
        Update: {
          created_at?: string
          grantee_org_id?: string | null
          grantee_user_id?: string | null
          id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_video_shares_grantee_org_id_fkey"
            columns: ["grantee_org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_video_shares_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "talent_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_videos: {
        Row: {
          created_at: string
          id: string
          recorded_on: string | null
          sport: string
          title: string
          updated_at: string
          url: string
          user_id: string
          visibility: string
        }
        Insert: {
          created_at?: string
          id?: string
          recorded_on?: string | null
          sport: string
          title: string
          updated_at?: string
          url: string
          user_id: string
          visibility?: string
        }
        Update: {
          created_at?: string
          id?: string
          recorded_on?: string | null
          sport?: string
          title?: string
          updated_at?: string
          url?: string
          user_id?: string
          visibility?: string
        }
        Relationships: []
      }
      taxonomy_disciplines: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          sport_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sport_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sport_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "taxonomy_disciplines_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "taxonomy_sports"
            referencedColumns: ["id"]
          },
        ]
      }
      taxonomy_sports: {
        Row: {
          categories: string[]
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          categories?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          categories?: string[]
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      training_preferences: {
        Row: {
          days: string[]
          equipment_owned: string | null
          format: string | null
          max_travel_km: number | null
          requirements: string | null
          time_of_day: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          days?: string[]
          equipment_owned?: string | null
          format?: string | null
          max_travel_km?: number | null
          requirements?: string | null
          time_of_day?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          days?: string[]
          equipment_owned?: string | null
          format?: string | null
          max_travel_km?: number | null
          requirements?: string | null
          time_of_day?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      verification_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: string | null
          id: number
          note: string | null
          request_id: string
          to_status: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          request_id: string
          to_status: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          request_id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "verification_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_requests: {
        Row: {
          assigned_to: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          evidence_paths: string[]
          expires_at: string | null
          id: string
          org_id: string | null
          requester_id: string
          statement: string | null
          status: string
          subject_id: string
          subject_type: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          evidence_paths?: string[]
          expires_at?: string | null
          id?: string
          org_id?: string | null
          requester_id: string
          statement?: string | null
          status?: string
          subject_id: string
          subject_type: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          evidence_paths?: string[]
          expires_at?: string | null
          id?: string
          org_id?: string | null
          requester_id?: string
          statement?: string | null
          status?: string
          subject_id?: string
          subject_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_application_note: {
        Args: { p_body: string; p_id: string }
        Returns: undefined
      }
      add_post_comment: {
        Args: { p_body: string; p_post: string }
        Returns: string
      }
      add_talent_milestone: {
        Args: {
          p_detail: string
          p_due_on: string
          p_plan: string
          p_title: string
        }
        Returns: string
      }
      add_talent_note: {
        Args: { p_entry: string; p_note: string }
        Returns: undefined
      }
      add_to_talent_pipeline: {
        Args: {
          p_athlete: string
          p_note?: string
          p_org?: string
          p_purpose: string
        }
        Returns: string
      }
      admin_category_breakdown: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          registration_type: string
          registrations: number
        }[]
      }
      admin_export_audit: { Args: { p_filters?: Json }; Returns: Json }
      admin_list_registrations: {
        Args: {
          p_category?: string
          p_from?: string
          p_page?: number
          p_page_size?: number
          p_status?: string
          p_to?: string
        }
        Returns: Json
      }
      admin_list_staff: {
        Args: never
        Returns: {
          display_name: string
          is_admin: boolean
          last_action_at: string
          roles: Json
          sportfo_id: string
          user_id: string
        }[]
      }
      admin_registration_kpis: { Args: never; Returns: Json }
      admin_registration_trend: {
        Args: { p_from: string; p_to: string }
        Returns: {
          day: string
          registrations: number
        }[]
      }
      admin_save_discipline: {
        Args: {
          p_id?: string
          p_is_active?: boolean
          p_name: string
          p_sport_id: string
        }
        Returns: string
      }
      admin_save_setting: {
        Args: { p_key: string; p_reason: string; p_value: Json }
        Returns: undefined
      }
      admin_save_sport: {
        Args: {
          p_categories: string[]
          p_id?: string
          p_is_active?: boolean
          p_name: string
        }
        Returns: string
      }
      admin_search_audit: {
        Args: { p_filters?: Json; p_page?: number }
        Returns: Json
      }
      admin_search_members: {
        Args: { p_query: string }
        Returns: {
          display_name: string
          is_admin: boolean
          registrations: string[]
          roles: Json
          sportfo_id: string
          user_id: string
        }[]
      }
      admin_set_achievement_verification_status: {
        Args: { p_achievement_id: string; p_status: string }
        Returns: {
          achievement_date: string | null
          achievement_type: string | null
          achievement_type_other: string | null
          athlete_profile_id: string
          certificate_level: string | null
          created_at: string
          description: string | null
          document_path: string | null
          id: string
          issuing_organization: string | null
          issuing_organization_other: string | null
          medal_type: string | null
          title: string | null
          updated_at: string
          verification_status: string
        }
        SetofOptions: {
          from: "*"
          to: "athlete_achievements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_role: {
        Args: {
          p_expires_at?: string
          p_grant: boolean
          p_reason: string
          p_role: string
          p_user: string
        }
        Returns: undefined
      }
      advance_service_request: {
        Args: { p_action: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      amend_talent_assessment: {
        Args: { p_assessment: string; p_reason: string }
        Returns: string
      }
      announce_to_event: {
        Args: {
          p_audience?: string
          p_body: string
          p_category?: string
          p_event: string
          p_title: string
        }
        Returns: number
      }
      apply_for_support: {
        Args: {
          p_accept_terms: boolean
          p_amount: number
          p_category: string
          p_details: string
          p_for?: string
          p_need_id: string
          p_programme: string
          p_share_consent: boolean
          p_title: string
        }
        Returns: string
      }
      assign_talent_assessment: {
        Args: {
          p_assessor?: string
          p_due_on?: string
          p_entry: string
          p_rubric: string
          p_sportfo_id?: string
        }
        Returns: string
      }
      assign_verification: {
        Args: { p_assign?: boolean; p_request_id: string }
        Returns: undefined
      }
      block_member: { Args: { p_user: string }; Returns: undefined }
      can_govern_talent_assessment: {
        Args: { p_assessment: string }
        Returns: boolean
      }
      cancel_account_request: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      cancel_event: {
        Args: { p_event: string; p_reason: string }
        Returns: undefined
      }
      cancel_guardian_invite: { Args: { p_invite: string }; Returns: undefined }
      cancel_talent_assessment: {
        Args: { p_assessment: string }
        Returns: undefined
      }
      cancel_talent_invitation: {
        Args: { p_invitation: string; p_reason: string }
        Returns: undefined
      }
      change_organisation_member: {
        Args: {
          p_org: string
          p_role: string
          p_title?: string
          p_user: string
        }
        Returns: undefined
      }
      change_posting_status: {
        Args: { p_action: string; p_id: string }
        Returns: string
      }
      claim_provisional_record: {
        Args: {
          p_as: string
          p_code: string
          p_date_of_birth: string
          p_relationship?: string
        }
        Returns: Json
      }
      claim_push_batch: {
        Args: { p_limit?: number }
        Returns: {
          body: string
          category: string
          devices: Json
          href: string
          id: number
          notification_id: string
          title: string
        }[]
      }
      commit_support: {
        Args: { p_amount: number; p_id: string; p_note?: string }
        Returns: undefined
      }
      complete_event: { Args: { p_event: string }; Returns: undefined }
      contact_applicant: { Args: { p_id: string }; Returns: string }
      create_account_request: {
        Args: { p_details?: string; p_kind: string }
        Returns: string
      }
      create_claim_code: { Args: { p_id: string }; Returns: string }
      create_cohort_claim_codes: {
        Args: { p_cohort: string }
        Returns: {
          code: string
          full_name: string
          is_minor: boolean
          roll_number: string
        }[]
      }
      create_guardian_invite: {
        Args: { p_relationship?: string }
        Returns: Json
      }
      create_organisation: {
        Args: {
          p_address?: string
          p_city?: string
          p_contact_email: string
          p_contact_phone?: string
          p_description?: string
          p_kind: string
          p_name: string
          p_registration_number?: string
          p_representative_name: string
          p_representative_role: string
          p_sports?: string[]
          p_state?: string
          p_tagline?: string
          p_website?: string
        }
        Returns: {
          id: string
          slug: string
        }[]
      }
      create_post: {
        Args: {
          p_as_org?: boolean
          p_audience: string
          p_body: string
          p_images?: Json
          p_kind: string
          p_link_href?: string
          p_link_title?: string
          p_media_agreed?: boolean
          p_org?: string
        }
        Returns: string
      }
      create_talent_plan: {
        Args: {
          p_entry: string
          p_milestones?: Json
          p_review_on: string
          p_summary: string
          p_title: string
        }
        Returns: string
      }
      decide_event_registrations: {
        Args: {
          p_event: string
          p_note?: string
          p_registrations: string[]
          p_status: string
        }
        Returns: number
      }
      decide_review: {
        Args: { p_reason?: string; p_review_id: string; p_status: string }
        Returns: undefined
      }
      decide_verification: {
        Args: {
          p_expires_at?: string
          p_reason?: string
          p_request_id: string
          p_status: string
        }
        Returns: undefined
      }
      declare_talent_conflict: {
        Args: {
          p_assessment: string
          p_details?: string
          p_has_conflict: boolean
        }
        Returns: undefined
      }
      delete_event_draft: { Args: { p_event: string }; Returns: undefined }
      delete_message: { Args: { p_message_id: string }; Returns: undefined }
      delete_post: { Args: { p_post: string }; Returns: string[] }
      delete_post_comment: { Args: { p_comment: string }; Returns: undefined }
      duplicate_posting: { Args: { p_id: string }; Returns: string }
      end_guardian_link: { Args: { p_link: string }; Returns: undefined }
      end_support_session: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      ensure_sportfo_id: { Args: never; Returns: string }
      export_applications: {
        Args: { p_posting: string }
        Returns: {
          application_id: string
          applied_at: string
          cover_note: string
          documents: Json
          fields: Json
          interview_at: string
          is_junior: boolean
          status: string
        }[]
      }
      export_event_registrants: {
        Args: { p_event: string }
        Returns: {
          age_on_day: number
          by_guardian: boolean
          category_name: string
          checked_in_at: string
          created_at: string
          display_name: string
          fee_inr: number
          gender: string
          is_junior: boolean
          note: string
          payment_method: string
          payment_status: string
          reference: string
          sportfo_id: string
          status: string
        }[]
      }
      export_my_data: { Args: never; Returns: Json }
      export_roster: {
        Args: { p_cohort?: string; p_org: string }
        Returns: Json
      }
      find_roster_duplicates: {
        Args: { p_cohort: string; p_org: string; p_rows: Json }
        Returns: number[]
      }
      finish_push: {
        Args: { p_error?: string; p_id: number; p_invalid_tokens?: string[] }
        Returns: undefined
      }
      generate_athlete_public_slug: {
        Args: { p_full_name: string }
        Returns: string
      }
      get_attachment_path: { Args: { p_attachment: string }; Returns: string }
      get_claim_preview: { Args: { p_code: string }; Returns: Json }
      get_default_context: { Args: never; Returns: string }
      get_event_counts: {
        Args: { p_event: string }
        Returns: {
          category_id: string
          confirmed: number
          pending: number
          waitlisted: number
        }[]
      }
      get_event_joining_details: { Args: { p_event: string }; Returns: string }
      get_event_registrants: {
        Args: {
          p_category?: string
          p_event: string
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_status?: string
        }
        Returns: {
          age_on_day: number
          by_guardian: boolean
          category_id: string
          category_name: string
          checked_in_at: string
          created_at: string
          decision_note: string
          display_name: string
          fee_inr: number
          gender: string
          is_junior: boolean
          note: string
          payment_method: string
          payment_note: string
          payment_status: string
          reference: string
          registration_id: string
          sportfo_id: string
          status: string
          total_count: number
          user_id: string
        }[]
      }
      get_event_results: {
        Args: { p_event: string }
        Returns: {
          category_id: string
          corrected_at: string
          correction_reason: string
          display_name: string
          is_mine: boolean
          mark: string
          note: string
          outcome: string
          placement: number
          public_slug: string
          registration_id: string
        }[]
      }
      get_feed: {
        Args: {
          p_author?: string
          p_before?: string
          p_before_id?: string
          p_kind?: string
          p_limit?: number
          p_org?: string
          p_scope?: string
        }
        Returns: {
          audience: string
          audience_org_name: string
          author_id: string
          body: string
          can_delete: boolean
          comment_count: number
          created_at: string
          id: string
          images: Json
          is_announcement: boolean
          is_following: boolean
          kind: string
          like_count: number
          liked: boolean
          link_href: string
          link_title: string
          org_id: string
          org_name: string
          org_slug: string
          org_verified: boolean
          removed_reason: string
          status: string
        }[]
      }
      get_guardian_children: { Args: never; Returns: Json }
      get_inbox: {
        Args: { p_before?: string; p_conversation?: string; p_limit?: number }
        Returns: {
          context_id: string
          context_type: string
          created_at: string
          has_minor: boolean
          id: string
          last_attachment: boolean
          last_body: string
          last_deleted: boolean
          last_message_at: string
          last_sender_id: string
          member_high: string
          member_low: string
          readers: Json
          state: string
          title: string
          unread: number
          viewer_role: string
        }[]
      }
      get_institution_roster: {
        Args: {
          p_cohort?: string
          p_org: string
          p_page?: number
          p_query?: string
          p_status?: string
        }
        Returns: Json
      }
      get_institution_summary: { Args: { p_org: string }; Returns: Json }
      get_managed_event_totals: {
        Args: { p_events: string[] }
        Returns: {
          confirmed: number
          event_id: string
          pending: number
        }[]
      }
      get_member_cards: {
        Args: { p_user_ids: string[] }
        Returns: {
          display_name: string
          is_junior: boolean
          is_masked: boolean
          photo_path: string
          public_slug: string
          role: string
          sportfo_id: string
          user_id: string
        }[]
      }
      get_message_contacts: {
        Args: { p_peer?: string }
        Returns: {
          blocked_reason: string
          context_id: string
          context_type: string
          title: string
          user_id: string
        }[]
      }
      get_messages: {
        Args: { p_before?: string; p_conversation: string; p_limit?: number }
        Returns: {
          attachments: Json
          body: string
          created_at: string
          id: string
          is_deleted: boolean
          sender_id: string
        }[]
      }
      get_my_access: { Args: never; Returns: Json }
      get_my_disclosable_profile: { Args: never; Returns: Json }
      get_my_event_registrations: {
        Args: { p_limit?: number; p_offset?: number; p_past?: boolean }
        Returns: {
          category_name: string
          ends_at: string
          id: string
          payment_status: string
          starts_at: string
          status: string
          title: string
          total_count: number
          user_id: string
        }[]
      }
      get_my_institution_records: { Args: never; Returns: Json }
      get_my_organisation_invitations: {
        Args: never
        Returns: {
          city: string
          invited_at: string
          invited_by: string
          is_verified: boolean
          kind: string
          name: string
          org_id: string
          role: string
          state: string
          title: string
        }[]
      }
      get_my_sessions: {
        Args: never
        Returns: {
          id: string
          is_current: boolean
          last_active_at: string
          started_at: string
          user_agent: string
        }[]
      }
      get_my_teams: {
        Args: never
        Returns: {
          age_group: string
          joined_at: string
          needs_consent: boolean
          org_is_public: boolean
          org_is_verified: boolean
          org_name: string
          org_slug: string
          sport: string
          status: string
          team_id: string
          team_name: string
        }[]
      }
      get_organisation_team_counts: {
        Args: { p_org: string }
        Returns: {
          athletes: number
          coaches: number
          invited: number
          team_id: string
        }[]
      }
      get_own_role_registration: {
        Args: { p_registration_type: string }
        Returns: Json
      }
      get_post: {
        Args: { p_post: string }
        Returns: {
          audience: string
          audience_org_name: string
          author_id: string
          body: string
          can_delete: boolean
          comment_count: number
          created_at: string
          id: string
          images: Json
          is_announcement: boolean
          is_following: boolean
          kind: string
          like_count: number
          liked: boolean
          link_href: string
          link_title: string
          org_id: string
          org_name: string
          org_slug: string
          org_verified: boolean
          removed_reason: string
          status: string
        }[]
      }
      get_product_event_totals: {
        Args: { p_from: string; p_to: string }
        Returns: {
          day: string
          name: string
          platform: string
          signed_in: boolean
          total: number
        }[]
      }
      get_provisional_member: { Args: { p_id: string }; Returns: Json }
      get_public_athlete_achievements: {
        Args: { p_slug: string }
        Returns: {
          achievement_date: string
          achievement_type: string
          achievement_type_other: string
          certificate_level: string
          description: string
          has_document: boolean
          issuing_organization: string
          issuing_organization_other: string
          title: string
          verification_status: string
        }[]
      }
      get_public_athlete_countries: {
        Args: never
        Returns: {
          country: string
        }[]
      }
      get_public_athlete_profile: {
        Args: { p_slug: string }
        Returns: {
          city: string
          club_academy: string
          coach_mentor: string
          competition_level: string
          country: string
          facebook_url: string
          full_name: string
          instagram_url: string
          nationality: string
          other_url: string
          position_role: string
          primary_sport: string
          profile_photo_path: string
          school_college: string
          secondary_sports: string[]
          short_bio: string
          skill_level: string
          sport_category: string
          sport_discipline: string
          sportfo_id: string
        }[]
      }
      get_public_member: {
        Args: { p_slug: string }
        Returns: {
          about: string
          city: string
          display_name: string
          headline: string
          kind: string
          organisations: Json
          photo_path: string
          slug: string
          sports: string[]
          state: string
          user_id: string
        }[]
      }
      get_public_registration_counts: { Args: never; Returns: Json }
      get_public_sporting_records: {
        Args: { p_slug: string }
        Returns: {
          details: string
          ended_on: string
          id: string
          is_verified: boolean
          kind: string
          level: string
          location: string
          organisation: string
          result: string
          sport: string
          started_on: string
          title: string
        }[]
      }
      get_reported_messages: {
        Args: { p_report_id: string }
        Returns: {
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string
          is_locked: boolean
          is_reported: boolean
          message_id: string
          sender_id: string
        }[]
      }
      get_talent_profile: {
        Args: { p_athlete: string; p_org?: string; p_purpose: string }
        Returns: Json
      }
      get_team_roster: {
        Args: { p_team: string }
        Returns: {
          display_name: string
          is_junior: boolean
          joined_at: string
          needs_consent: boolean
          photo_path: string
          position_role: string
          sportfo_id: string
          status: string
          user_id: string
        }[]
      }
      grant_guardian_consent: {
        Args: {
          p_language?: string
          p_link: string
          p_notice_version: string
          p_purposes: string[]
        }
        Returns: undefined
      }
      health_check: { Args: never; Returns: boolean }
      import_roster: {
        Args: {
          p_cohort: string
          p_file_name: string
          p_file_sha256: string
          p_issues?: Json
          p_org: string
          p_rows: Json
          p_total: number
        }
        Returns: Json
      }
      invite_organisation_member: {
        Args: {
          p_org: string
          p_role: string
          p_sportfo_id: string
          p_title?: string
        }
        Returns: undefined
      }
      invite_talent: {
        Args: {
          p_entry: string
          p_location?: string
          p_message: string
          p_respond_by: string
          p_trial_at?: string
        }
        Returns: string
      }
      invite_team_athlete: {
        Args: { p_position?: string; p_sportfo_id: string; p_team: string }
        Returns: boolean
      }
      is_current_user_admin: { Args: never; Returns: boolean }
      leave_institution_record: { Args: { p_id: string }; Returns: undefined }
      list_talent_assessors: { Args: { p_org: string }; Returns: string[] }
      make_everything_private: { Args: never; Returns: undefined }
      mark_application_viewed: { Args: { p_id: string }; Returns: undefined }
      mark_conversation_read: {
        Args: { p_conversation: string }
        Returns: undefined
      }
      message_service_request: {
        Args: { p_id: string; p_note: string }
        Returns: undefined
      }
      moderate_member_listing: {
        Args: { p_reason: string; p_slug: string }
        Returns: undefined
      }
      move_talent_entry: {
        Args: {
          p_entry: string
          p_note?: string
          p_outcome?: string
          p_stage: string
        }
        Returns: undefined
      }
      my_support_needs: {
        Args: { p_for?: string }
        Returns: {
          amount_inr: number
          category: string
          details: string
          id: string
          title: string
        }[]
      }
      open_conversation: {
        Args: { p_id?: string; p_to: string; p_type?: string }
        Returns: string
      }
      owns_athlete_profile: { Args: { profile_id: string }; Returns: boolean }
      propose_service_terms: {
        Args: {
          p_cancellation: string
          p_duration: number
          p_fee: number
          p_id: string
          p_mode: string
          p_refund: string
          p_scope: string
          p_starts_at: string
          p_venue: string
        }
        Returns: number
      }
      publish_event_results: {
        Args: { p_category: string }
        Returns: undefined
      }
      recall_event: { Args: { p_event: string }; Returns: undefined }
      record_event_payment: {
        Args: {
          p_method?: string
          p_note?: string
          p_registration: string
          p_status: string
        }
        Returns: undefined
      }
      record_posting_view: { Args: { p_id: string }; Returns: undefined }
      record_support: {
        Args: {
          p_amount: number
          p_date: string
          p_documents?: string[]
          p_id: string
          p_note: string
          p_stage: string
        }
        Returns: undefined
      }
      redeem_guardian_code: {
        Args: { p_code: string; p_relationship?: string }
        Returns: Json
      }
      register_for_event: {
        Args: {
          p_category: string
          p_note?: string
          p_participant?: string
          p_terms_version: number
        }
        Returns: string
      }
      register_push_device: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      release_support: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      remove_organisation_member: {
        Args: { p_org: string; p_user: string }
        Returns: undefined
      }
      remove_provisional_member: { Args: { p_id: string }; Returns: undefined }
      report_content: {
        Args: {
          p_category: string
          p_details?: string
          p_entity_id: string
          p_entity_type: string
        }
        Returns: string
      }
      report_context: { Args: { p_report_id: string }; Returns: Json }
      request_dob_correction: {
        Args: {
          p_dob: string
          p_evidence: string[]
          p_reason: string
          p_user: string
        }
        Returns: undefined
      }
      request_event_contact: { Args: { p_event: string }; Returns: string }
      request_event_results_verification: {
        Args: { p_category: string; p_evidence?: string[]; p_statement: string }
        Returns: string
      }
      request_record_verification: {
        Args: {
          p_document_ids: string[]
          p_statement?: string
          p_subject_id: string
          p_subject_type: string
        }
        Returns: string
      }
      request_service: {
        Args: {
          p_for?: string
          p_kind: string
          p_listing: string
          p_message: string
          p_preferred_start?: string
          p_sport?: string
        }
        Returns: string
      }
      request_talent_correction: {
        Args: { p_assessment: string; p_reason: string }
        Returns: string
      }
      resolve_account_request: {
        Args: { p_request_id: string; p_resolution?: string; p_status: string }
        Returns: undefined
      }
      resolve_report: {
        Args: {
          p_outcome: string
          p_report_id: string
          p_resolution: string
          p_suspend_organisation?: boolean
          p_take_down?: boolean
        }
        Returns: undefined
      }
      resolve_service_dispute: {
        Args: { p_id: string; p_note: string; p_outcome: string }
        Returns: undefined
      }
      resolve_talent_conflict: {
        Args: {
          p_acknowledge: boolean
          p_assessment: string
          p_assessor?: string
          p_note: string
          p_sportfo_id?: string
        }
        Returns: undefined
      }
      resolve_talent_correction: {
        Args: { p_accept: boolean; p_request: string; p_response: string }
        Returns: undefined
      }
      respond_organisation_invitation: {
        Args: { p_accept: boolean; p_org: string }
        Returns: undefined
      }
      respond_service_terms: {
        Args: {
          p_accept: boolean
          p_id: string
          p_note?: string
          p_version: number
        }
        Returns: undefined
      }
      respond_talent_invitation: {
        Args: { p_accept: boolean; p_invitation: string; p_note?: string }
        Returns: string
      }
      respond_team_invitation: {
        Args: { p_accept: boolean; p_team: string }
        Returns: undefined
      }
      respond_to_clarification: {
        Args: {
          p_evidence_paths?: string[]
          p_request_id: string
          p_response: string
        }
        Returns: undefined
      }
      review_talent_plan: {
        Args: { p_next_review_on: string; p_note: string; p_plan: string }
        Returns: undefined
      }
      revoke_document_share: {
        Args: { p_share_id: string }
        Returns: undefined
      }
      rollback_import: { Args: { p_import: string }; Returns: number }
      save_athlete_registration: {
        Args: {
          p_aadhaar_or_govt_id?: string
          p_achievements?: Json
          p_awards_recognition: string
          p_city: string
          p_club_academy: string
          p_coach_mentor: string
          p_competition_level?: string
          p_competition_level_other?: string
          p_country: string
          p_date_of_birth: string
          p_email: string
          p_emergency_contact?: string
          p_employment_type?: string
          p_facebook_url?: string
          p_full_name: string
          p_gender: string
          p_instagram_url?: string
          p_job_title?: string
          p_mobile_number: string
          p_nationality: string
          p_organization?: string
          p_other_url?: string
          p_position_role: string
          p_preferred_language?: string
          p_primary_sport: string
          p_profile_photo_path?: string
          p_profile_status: string
          p_scholarship_recipient: boolean
          p_school_college: string
          p_secondary_sports?: string[]
          p_shoe_size?: string
          p_short_bio?: string
          p_shorts_size?: string
          p_skill_level: string
          p_sport_category: string
          p_sport_discipline: string
          p_state?: string
          p_support_needed?: string[]
          p_support_needed_other?: string
          p_track_suit_size?: string
          p_tshirt_size?: string
          p_years_experience?: string
        }
        Returns: Json
      }
      save_cohort: {
        Args: { p_id: string; p_name: string; p_org: string; p_season?: string }
        Returns: string
      }
      save_event: {
        Args: {
          p_categories: Json
          p_details: Json
          p_event: string
          p_org: string
        }
        Returns: {
          event_id: string
          event_slug: string
        }[]
      }
      save_event_results: {
        Args: {
          p_category: string
          p_reason?: string
          p_results: Json
          p_source: string
          p_source_detail: string
        }
        Returns: number
      }
      save_member_listing: {
        Args: {
          p_about?: string
          p_city?: string
          p_headline: string
          p_listed?: boolean
          p_registration_type: string
          p_sports?: string[]
          p_state?: string
        }
        Returns: undefined
      }
      save_organisation_team: {
        Args: {
          p_age_group?: string
          p_description?: string
          p_is_public?: boolean
          p_name: string
          p_org: string
          p_sport: string
          p_team: string
        }
        Returns: string
      }
      save_posting: {
        Args: { p_data: Json; p_id?: string; p_kind: string; p_org: string }
        Returns: Json
      }
      save_posting_for_later: {
        Args: { p_id: string; p_saved: boolean }
        Returns: undefined
      }
      save_provisional_member: {
        Args: { p_cohort: string; p_details: Json; p_id: string }
        Returns: string
      }
      save_role_registration: {
        Args: { p_fields: Json; p_registration_type: string; p_status: string }
        Returns: Json
      }
      save_service: { Args: { p: Json; p_id: string }; Returns: string }
      save_support_programme: {
        Args: { p: Json; p_id: string; p_org: string }
        Returns: string
      }
      save_talent_assessment: {
        Args: {
          p_assessed_on: string
          p_assessment: string
          p_conditions: string
          p_context: string
          p_evidence: string
          p_limitations: string
          p_observations: string
          p_ratings: Json
          p_recommendation: string
          p_submit: boolean
        }
        Returns: undefined
      }
      save_talent_discovery: {
        Args: {
          p_availability: string[]
          p_available_from: string
          p_discoverable: boolean
          p_note: string
          p_show_assessments: boolean
          p_show_results: boolean
          p_show_videos: boolean
          p_user: string
        }
        Returns: undefined
      }
      save_talent_rubric: {
        Args: {
          p_criteria: Json
          p_description: string
          p_name: string
          p_org: string
          p_rubric: string
          p_sport: string
        }
        Returns: string
      }
      search_events: {
        Args: {
          p_age?: number
          p_city?: string
          p_from?: string
          p_gender?: string
          p_limit?: number
          p_offset?: number
          p_open_only?: boolean
          p_org?: string
          p_past?: boolean
          p_query?: string
          p_sport?: string
          p_state?: string
          p_to?: string
        }
        Returns: {
          category_count: number
          city: string
          ends_at: string
          id: string
          is_online: boolean
          max_fee: number
          min_fee: number
          org_name: string
          org_slug: string
          org_verified: boolean
          registration_closes_at: string
          registration_opens_at: string
          slug: string
          sport: string
          starts_at: string
          state: string
          status: string
          summary: string
          title: string
          total_count: number
          venue_name: string
        }[]
      }
      search_postings: {
        Args: {
          p_age_from?: number
          p_age_to?: number
          p_city?: string
          p_closing_days?: number
          p_employment?: string
          p_experience?: number
          p_for_me?: boolean
          p_free?: boolean
          p_kind: string
          p_limit?: number
          p_mode?: string
          p_offset?: number
          p_org?: string
          p_query?: string
          p_sort?: string
          p_sport?: string
          p_state?: string
          p_type?: string
        }
        Returns: {
          city: string
          deadline: string
          employment_type: string
          fee_amount: number
          gender: string
          id: string
          max_age: number
          method: string
          min_age: number
          min_experience: number
          mode: string
          org_name: string
          org_slug: string
          published_at: string
          salary_max: number
          salary_min: number
          salary_period: string
          slug: string
          sport: string
          starts_on: string
          state: string
          support_details: string
          title: string
          total: number
          type: string
        }[]
      }
      search_public_athletes: {
        Args: {
          p_city?: string
          p_competition_level?: string
          p_country?: string
          p_page?: number
          p_page_size?: number
          p_parallel_track?: string
          p_query?: string
          p_skill_level?: string
          p_sport?: string
        }
        Returns: Json
      }
      search_public_people: {
        Args: {
          p_kind?: string
          p_page?: number
          p_page_size?: number
          p_query?: string
          p_sport?: string
          p_state?: string
        }
        Returns: {
          city: string
          display_name: string
          headline: string
          kind: string
          photo_path: string
          slug: string
          sports: string[]
          state: string
          total_count: number
        }[]
      }
      search_services: {
        Args: {
          p_category?: string
          p_city?: string
          p_limit?: number
          p_mode?: string
          p_offset?: number
          p_q?: string
          p_sport?: string
          p_state?: string
          p_verified?: boolean
        }
        Returns: {
          age_groups: string[]
          category: string
          city: string
          duration_minutes: number
          id: string
          mode: string
          price_inr: number
          price_unit: string
          provider_name: string
          rating: number
          rating_count: number
          slug: string
          sports: string[]
          state: string
          title: string
          total_count: number
          verified_credentials: string[]
        }[]
      }
      search_talent: {
        Args: {
          p_age_band?: string
          p_availability?: string
          p_category?: string
          p_level?: string
          p_limit?: number
          p_offset?: number
          p_org?: string
          p_purpose: string
          p_sort?: string
          p_sports?: string[]
          p_state?: string
          p_verified_only?: boolean
        }
        Returns: {
          age_band: string
          athlete_user_id: string
          availability: string[]
          available_from: string
          city: string
          competition_level: string
          discipline: string
          sport: string
          state: string
          total_count: number
          updated_at: string
          verified_results: number
        }[]
      }
      send_message: {
        Args: {
          p_body: string
          p_conversation: string
          p_documents?: string[]
          p_message_id: string
        }
        Returns: string
      }
      service_feedback_state: { Args: { p_request: string }; Returns: string }
      service_open_slots: {
        Args: { p_listing: string }
        Returns: {
          starts_at: string
        }[]
      }
      set_application_status: {
        Args: {
          p_id: string
          p_interview_at?: string
          p_interview_location?: string
          p_note?: string
          p_status: string
        }
        Returns: undefined
      }
      set_athlete_profile_visibility: {
        Args: { p_is_public: boolean }
        Returns: {
          is_public: boolean
          public_slug: string
        }[]
      }
      set_cohort_archived: {
        Args: { p_archived: boolean; p_cohort: string }
        Returns: undefined
      }
      set_cohort_staff: {
        Args: { p_assigned: boolean; p_cohort: string; p_user: string }
        Returns: undefined
      }
      set_conversation_lock: {
        Args: { p_conversation: string; p_locked: boolean; p_reason: string }
        Returns: undefined
      }
      set_default_context: { Args: { p_context: string }; Returns: undefined }
      set_event_check_in: {
        Args: { p_present: boolean; p_registration: string }
        Returns: undefined
      }
      set_follow: {
        Args: { p_follow: boolean; p_org?: string; p_user?: string }
        Returns: undefined
      }
      set_member_suspension: {
        Args: { p_days: number; p_reason: string; p_user: string }
        Returns: undefined
      }
      set_organisation_logo: {
        Args: { p_org: string; p_path: string }
        Returns: undefined
      }
      set_organisation_status: {
        Args: { p_org: string; p_reason: string; p_status: string }
        Returns: undefined
      }
      set_organisation_team_archived: {
        Args: { p_archived: boolean; p_team: string }
        Returns: undefined
      }
      set_post_like: {
        Args: { p_liked: boolean; p_post: string }
        Returns: number
      }
      set_service_status: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      set_support_programme_status: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      set_talent_milestone_status: {
        Args: { p_milestone: string; p_status: string }
        Returns: undefined
      }
      set_talent_plan_status: {
        Args: { p_plan: string; p_status: string }
        Returns: undefined
      }
      set_talent_rubric_archived: {
        Args: { p_archived: boolean; p_rubric: string }
        Returns: undefined
      }
      set_team_athlete: {
        Args: {
          p_position?: string
          p_status: string
          p_team: string
          p_user: string
        }
        Returns: undefined
      }
      set_team_coach: {
        Args: { p_assigned: boolean; p_team: string; p_user: string }
        Returns: undefined
      }
      share_document: {
        Args: {
          p_document_id: string
          p_expires_on?: string
          p_org_id?: string
          p_reason: string
          p_sportfo_id?: string
        }
        Returns: string
      }
      sportfo_id_exists: { Args: { p_sportfo_id: string }; Returns: boolean }
      staff_operations: { Args: never; Returns: Json }
      start_support_session: {
        Args: { p_member: string; p_minutes?: number; p_reason: string }
        Returns: string
      }
      submit_application: {
        Args: {
          p_consent: boolean
          p_cover_note: string
          p_documents: string[]
          p_fields: string[]
          p_posting: string
        }
        Returns: string
      }
      submit_claim: {
        Args: {
          p_evidence_paths?: string[]
          p_statement?: string
          p_subject_type: string
          p_title: string
        }
        Returns: string
      }
      submit_event: { Args: { p_event: string }; Returns: undefined }
      submit_guardian_evidence: {
        Args: { p_evidence: string[]; p_link: string; p_statement?: string }
        Returns: undefined
      }
      submit_organisation_verification: {
        Args: { p_evidence?: string[]; p_org: string; p_statement?: string }
        Returns: string
      }
      submit_service_credential: {
        Args: {
          p_documents: string[]
          p_id: string
          p_issued_year: number
          p_issuer: string
          p_qualification: string
          p_scope: string
          p_years: number
        }
        Returns: string
      }
      submit_service_feedback: {
        Args: { p_comment?: string; p_rating: number; p_request: string }
        Returns: string
      }
      submit_talent_access: {
        Args: {
          p_credentials: string
          p_evidence: string[]
          p_experience: string
          p_organisation: string
          p_role: string
          p_sports: string[]
        }
        Returns: string
      }
      support_find_member: { Args: { p_sportfo_id: string }; Returns: Json }
      support_impact: { Args: { p_programme: string }; Returns: Json }
      support_matches: {
        Args: { p_for?: string }
        Returns: {
          is_match: boolean
          programme_id: string
          reasons: Json
        }[]
      }
      support_session_details: { Args: { p_session_id: string }; Returns: Json }
      sweep_expired_verifications: { Args: never; Returns: number }
      track_product_event: {
        Args: { p_name: string; p_platform: string }
        Returns: undefined
      }
      transfer_organisation_ownership: {
        Args: { p_org: string; p_user: string }
        Returns: undefined
      }
      triage_report: {
        Args: { p_action: string; p_report_id: string }
        Returns: undefined
      }
      unblock_member: { Args: { p_user: string }; Returns: undefined }
      unregister_push_device: { Args: { p_token: string }; Returns: undefined }
      update_organisation: {
        Args: {
          p_city: string
          p_description: string
          p_is_public: boolean
          p_kind: string
          p_name: string
          p_org: string
          p_sports: string[]
          p_state: string
          p_tagline: string
          p_website: string
        }
        Returns: boolean
      }
      update_organisation_private: {
        Args: {
          p_address: string
          p_contact_email: string
          p_contact_phone: string
          p_org: string
          p_registration_number: string
          p_representative_name: string
          p_representative_role: string
        }
        Returns: boolean
      }
      update_support_application: {
        Args: { p_action: string; p_id: string; p_note?: string }
        Returns: undefined
      }
      verification_subject: { Args: { p_request_id: string }; Returns: Json }
      withdraw_application: {
        Args: { p_id: string; p_reason?: string }
        Returns: undefined
      }
      withdraw_event_registration: {
        Args: { p_registration: string }
        Returns: undefined
      }
      withdraw_guardian_consent: {
        Args: { p_child: string; p_purpose: string }
        Returns: undefined
      }
      withdraw_verification: {
        Args: { p_request_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

