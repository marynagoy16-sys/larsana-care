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
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      academy_certificates: {
        Row: {
          enrollment_id: string
          id: string
          issued_at: string
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          enrollment_id: string
          id?: string
          issued_at?: string
          storage_path?: string | null
        }
        Update: {
          enrollment_id?: string
          id?: string
          issued_at?: string
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_certificates_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: true
            referencedRelation: "academy_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_courses: {
        Row: {
          audience: Database["public"]["Enums"]["academy_audience"]
          created_at: string
          description: string | null
          estimated_minutes: number | null
          id: string
          is_mandatory: boolean
          is_published: boolean
          points_award: number
          profession: Database["public"]["Enums"]["profession_type"] | null
          slug: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: Database["public"]["Enums"]["academy_audience"]
          created_at?: string
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          is_mandatory?: boolean
          is_published?: boolean
          points_award?: number
          profession?: Database["public"]["Enums"]["profession_type"] | null
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          audience?: Database["public"]["Enums"]["academy_audience"]
          created_at?: string
          description?: string | null
          estimated_minutes?: number | null
          id?: string
          is_mandatory?: boolean
          is_published?: boolean
          points_award?: number
          profession?: Database["public"]["Enums"]["profession_type"] | null
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      academy_enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          enrolled_at: string
          id: string
          professional_id: string
          status: Database["public"]["Enums"]["academy_enrollment_status"]
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          enrolled_at?: string
          id?: string
          professional_id: string
          status?: Database["public"]["Enums"]["academy_enrollment_status"]
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          enrolled_at?: string
          id?: string
          professional_id?: string
          status?: Database["public"]["Enums"]["academy_enrollment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "academy_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_enrollments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_enrollments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_gate_rules: {
        Row: {
          block_message: string | null
          course_id: string | null
          effective_from: string | null
          effective_until: string | null
          gate_target: Database["public"]["Enums"]["academy_gate_target"]
          id: string
          is_enabled: boolean
          required_lesson_ids: string[]
          required_module_ids: string[]
          requirement_type: Database["public"]["Enums"]["academy_requirement_type"]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          block_message?: string | null
          course_id?: string | null
          effective_from?: string | null
          effective_until?: string | null
          gate_target: Database["public"]["Enums"]["academy_gate_target"]
          id?: string
          is_enabled?: boolean
          required_lesson_ids?: string[]
          required_module_ids?: string[]
          requirement_type?: Database["public"]["Enums"]["academy_requirement_type"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          block_message?: string | null
          course_id?: string | null
          effective_from?: string | null
          effective_until?: string | null
          gate_target?: Database["public"]["Enums"]["academy_gate_target"]
          id?: string
          is_enabled?: boolean
          required_lesson_ids?: string[]
          required_module_ids?: string[]
          requirement_type?: Database["public"]["Enums"]["academy_requirement_type"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_gate_rules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_gate_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_gate_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_gate_rules_log: {
        Row: {
          changed_at: string
          changed_by: string | null
          gate_target: Database["public"]["Enums"]["academy_gate_target"] | null
          id: string
          new_config: NonNullable<Json>
          preset: Database["public"]["Enums"]["academy_gate_preset"] | null
          previous_config: Json | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          gate_target?:
            | Database["public"]["Enums"]["academy_gate_target"]
            | null
          id?: string
          new_config: NonNullable<Json>
          preset?: Database["public"]["Enums"]["academy_gate_preset"] | null
          previous_config?: Json | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          gate_target?:
            | Database["public"]["Enums"]["academy_gate_target"]
            | null
          id?: string
          new_config?: NonNullable<Json>
          preset?: Database["public"]["Enums"]["academy_gate_preset"] | null
          previous_config?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_gate_rules_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_gate_rules_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_lesson_materials: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          sort_order: number
          storage_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          sort_order?: number
          storage_path: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          sort_order?: number
          storage_path?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_lesson_materials_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_lesson_progress: {
        Row: {
          completed_at: string | null
          enrollment_id: string
          id: string
          last_position_seconds: number
          lesson_id: string
          progress_percent: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          enrollment_id: string
          id?: string
          last_position_seconds?: number
          lesson_id: string
          progress_percent?: number
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          enrollment_id?: string
          id?: string
          last_position_seconds?: number
          lesson_id?: string
          progress_percent?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_lesson_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "academy_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_lessons: {
        Row: {
          content: string | null
          content_type: Database["public"]["Enums"]["academy_content_type"]
          created_at: string
          description: string | null
          duration_seconds: number | null
          id: string
          is_published: boolean
          metadata: NonNullable<Json>
          module_id: string
          slug: string
          sort_order: number
          storage_path: string | null
          title: string
          updated_at: string
          video_external_id: string | null
          video_provider: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          content_type?: Database["public"]["Enums"]["academy_content_type"]
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          is_published?: boolean
          metadata?: NonNullable<Json>
          module_id: string
          slug: string
          sort_order?: number
          storage_path?: string | null
          title: string
          updated_at?: string
          video_external_id?: string | null
          video_provider?: string
        }
        Update: {
          content?: string | null
          content_type?: Database["public"]["Enums"]["academy_content_type"]
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          is_published?: boolean
          metadata?: NonNullable<Json>
          module_id?: string
          slug?: string
          sort_order?: number
          storage_path?: string | null
          title?: string
          updated_at?: string
          video_external_id?: string | null
          video_provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "academy_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_modules: {
        Row: {
          code: string
          course_id: string
          created_at: string
          description: string | null
          id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          code: string
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title: string
        }
        Update: {
          code?: string
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "academy_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_platform_settings: {
        Row: {
          academy_enabled: boolean
          active_preset: Database["public"]["Enums"]["academy_gate_preset"]
          gates_master_enabled: boolean
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          academy_enabled?: boolean
          active_preset?: Database["public"]["Enums"]["academy_gate_preset"]
          gates_master_enabled?: boolean
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          academy_enabled?: boolean
          active_preset?: Database["public"]["Enums"]["academy_gate_preset"]
          gates_master_enabled?: boolean
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_quiz_responses: {
        Row: {
          answers: NonNullable<Json>
          id: string
          lesson_id: string
          passed: boolean
          professional_id: string
          score: number | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          id?: string
          lesson_id: string
          passed?: boolean
          professional_id: string
          score?: number | null
          submitted_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          id?: string
          lesson_id?: string
          passed?: boolean
          professional_id?: string
          score?: number | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_quiz_responses_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "academy_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_quiz_responses_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_quiz_responses_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      account_deletion_requests: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          created_at: string
          id: string
          processed_at: string | null
          processing_notes: string | null
          processing_outcome: string | null
          requested_at: string
          scheduled_deletion_at: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          id?: string
          processed_at?: string | null
          processing_notes?: string | null
          processing_outcome?: string | null
          requested_at?: string
          scheduled_deletion_at: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          created_at?: string
          id?: string
          processed_at?: string | null
          processing_notes?: string | null
          processing_outcome?: string | null
          requested_at?: string
          scheduled_deletion_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      asaas_customers: {
        Row: {
          asaas_customer_id: string
          created_at: string
          id: string
          patient_id: string
        }
        ComputedFields: never
        Insert: {
          asaas_customer_id: string
          created_at?: string
          id?: string
          patient_id: string
        }
        Update: {
          asaas_customer_id?: string
          created_at?: string
          id?: string
          patient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "asaas_customers_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_customers_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: true
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_attachments: {
        Row: {
          assessment_id: string
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          assessment_id?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_attachments_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "initial_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_charges: {
        Row: {
          amount_cents: number
          assessment_id: string
          charge_id: string | null
          created_at: string
          due_days: number
          id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          assessment_id: string
          charge_id?: string | null
          created_at?: string
          due_days?: number
          id?: string
        }
        Update: {
          amount_cents?: number
          assessment_id?: string
          charge_id?: string | null
          created_at?: string
          due_days?: number
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_charges_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: true
            referencedRelation: "initial_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_charges_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_charges_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges_patient"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_pp_repasses: {
        Row: {
          amount_cents: number
          applied_percent: number | null
          asaas_transfer_id: string | null
          assessment_id: string | null
          base_session_price_cents: number | null
          charge_id: string | null
          created_at: string
          cycle_id: string | null
          demand_id: string | null
          due_date: string | null
          id: string
          invoice_file_name: string | null
          invoice_rejection_notes: string | null
          invoice_storage_path: string | null
          invoice_uploaded_at: string | null
          invoice_validated_at: string | null
          invoice_validated_by: string | null
          outcome: string | null
          patient_id: string | null
          professional_id: string
          status: Database["public"]["Enums"]["transfer_status"]
          transferred_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          applied_percent?: number | null
          asaas_transfer_id?: string | null
          assessment_id?: string | null
          base_session_price_cents?: number | null
          charge_id?: string | null
          created_at?: string
          cycle_id?: string | null
          demand_id?: string | null
          due_date?: string | null
          id?: string
          invoice_file_name?: string | null
          invoice_rejection_notes?: string | null
          invoice_storage_path?: string | null
          invoice_uploaded_at?: string | null
          invoice_validated_at?: string | null
          invoice_validated_by?: string | null
          outcome?: string | null
          patient_id?: string | null
          professional_id: string
          status?: Database["public"]["Enums"]["transfer_status"]
          transferred_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          applied_percent?: number | null
          asaas_transfer_id?: string | null
          assessment_id?: string | null
          base_session_price_cents?: number | null
          charge_id?: string | null
          created_at?: string
          cycle_id?: string | null
          demand_id?: string | null
          due_date?: string | null
          id?: string
          invoice_file_name?: string | null
          invoice_rejection_notes?: string | null
          invoice_storage_path?: string | null
          invoice_uploaded_at?: string | null
          invoice_validated_at?: string | null
          invoice_validated_by?: string | null
          outcome?: string | null
          patient_id?: string | null
          professional_id?: string
          status?: Database["public"]["Enums"]["transfer_status"]
          transferred_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_pp_repasses_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "initial_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: true
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: true
            referencedRelation: "charges_patient"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_invoice_validated_by_fkey"
            columns: ["invoice_validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_invoice_validated_by_fkey"
            columns: ["invoice_validated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_pp_repasses_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_status_history: {
        Row: {
          assessment_id: string
          changed_at: string
          changed_by: string | null
          from_status: Database["public"]["Enums"]["assessment_status"] | null
          id: string
          notes: string | null
          to_status: Database["public"]["Enums"]["assessment_status"]
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["assessment_status"] | null
          id?: string
          notes?: string | null
          to_status: Database["public"]["Enums"]["assessment_status"]
        }
        Update: {
          assessment_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["assessment_status"] | null
          id?: string
          notes?: string | null
          to_status?: Database["public"]["Enums"]["assessment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "assessment_status_history_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "initial_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_sheets: {
        Row: {
          created_at: string
          cycle_id: string
          id: string
          patient_id: string
          professional_id: string
          session_id: string | null
          storage_path: string | null
          validated_at: string | null
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_id: string
          id?: string
          patient_id: string
          professional_id: string
          session_id?: string | null
          storage_path?: string | null
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          created_at?: string
          cycle_id?: string
          id?: string
          patient_id?: string
          professional_id?: string
          session_id?: string | null
          storage_path?: string | null
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_sheets_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sheets_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: unknown
          new_values: Json | null
          old_values: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown
          new_values?: Json | null
          old_values?: Json | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown
          new_values?: Json | null
          old_values?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bulk_import_runs: {
        Row: {
          created_at: string
          created_count: number
          error_count: number
          id: string
          import_kind: string
          row_count: number
          started_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_count?: number
          error_count?: number
          id?: string
          import_kind: string
          row_count?: number
          started_by?: string | null
        }
        Update: {
          created_at?: string
          created_count?: number
          error_count?: number
          id?: string
          import_kind?: string
          row_count?: number
          started_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bulk_import_runs_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bulk_import_runs_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cardiorrespiratory_habilitation_log: {
        Row: {
          admin_notes: string | null
          changed_by: string | null
          created_at: string
          from_status:
            | Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
            | null
          id: string
          professional_id: string
          to_status: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          changed_by?: string | null
          created_at?: string
          from_status?:
            | Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
            | null
          id?: string
          professional_id: string
          to_status: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
        }
        Update: {
          admin_notes?: string | null
          changed_by?: string | null
          created_at?: string
          from_status?:
            | Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
            | null
          id?: string
          professional_id?: string
          to_status?: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
        }
        Relationships: [
          {
            foreignKeyName: "cardiorrespiratory_habilitation_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardiorrespiratory_habilitation_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardiorrespiratory_habilitation_log_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardiorrespiratory_habilitation_log_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      care_cycles: {
        Row: {
          active_pause_id: string | null
          assigned_professional_id: string
          closed_at: string | null
          created_at: string
          cycle_number: number
          id: string
          is_first_month_capture: boolean
          larsana_percentage: number | null
          patient_id: string
          patient_level: Database["public"]["Enums"]["patient_level"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          payment_timing: Database["public"]["Enums"]["cycle_payment_timing"]
          pp_percentage: number | null
          pricing_version_id: string
          region_id: string | null
          reschedule_count_consecutive: number
          session_count: number
          session_unit_price_cents: number
          started_at: string | null
          status: Database["public"]["Enums"]["cycle_status"]
          total_amount_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_pause_id?: string | null
          assigned_professional_id: string
          closed_at?: string | null
          created_at?: string
          cycle_number: number
          id?: string
          is_first_month_capture?: boolean
          larsana_percentage?: number | null
          patient_id: string
          patient_level: Database["public"]["Enums"]["patient_level"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          payment_timing?: Database["public"]["Enums"]["cycle_payment_timing"]
          pp_percentage?: number | null
          pricing_version_id: string
          region_id?: string | null
          reschedule_count_consecutive?: number
          session_count: number
          session_unit_price_cents: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["cycle_status"]
          total_amount_cents: number
          updated_at?: string
        }
        Update: {
          active_pause_id?: string | null
          assigned_professional_id?: string
          closed_at?: string | null
          created_at?: string
          cycle_number?: number
          id?: string
          is_first_month_capture?: boolean
          larsana_percentage?: number | null
          patient_id?: string
          patient_level?: Database["public"]["Enums"]["patient_level"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          payment_timing?: Database["public"]["Enums"]["cycle_payment_timing"]
          pp_percentage?: number | null
          pricing_version_id?: string
          region_id?: string | null
          reschedule_count_consecutive?: number
          session_count?: number
          session_unit_price_cents?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["cycle_status"]
          total_amount_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_cycles_active_pause_id_fkey"
            columns: ["active_pause_id"]
            isOneToOne: false
            referencedRelation: "pause_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_pricing_version_id_fkey"
            columns: ["pricing_version_id"]
            isOneToOne: false
            referencedRelation: "pricing_matrix_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      care_handovers: {
        Row: {
          created_at: string
          cycle_id: string
          demand_id: string | null
          from_professional_id: string | null
          id: string
          initiated_by_role: string
          initiated_by_user: string | null
          patient_id: string
          preferred_professional_id: string | null
          reason_code: string
          reason_text: string | null
          resolved_at: string | null
          status: string
          to_professional_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_id: string
          demand_id?: string | null
          from_professional_id?: string | null
          id?: string
          initiated_by_role: string
          initiated_by_user?: string | null
          patient_id: string
          preferred_professional_id?: string | null
          reason_code: string
          reason_text?: string | null
          resolved_at?: string | null
          status?: string
          to_professional_id?: string | null
        }
        Update: {
          created_at?: string
          cycle_id?: string
          demand_id?: string | null
          from_professional_id?: string | null
          id?: string
          initiated_by_role?: string
          initiated_by_user?: string | null
          patient_id?: string
          preferred_professional_id?: string | null
          reason_code?: string
          reason_text?: string | null
          resolved_at?: string | null
          status?: string
          to_professional_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "care_handovers_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_from_professional_id_fkey"
            columns: ["from_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_from_professional_id_fkey"
            columns: ["from_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_preferred_professional_id_fkey"
            columns: ["preferred_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_preferred_professional_id_fkey"
            columns: ["preferred_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_to_professional_id_fkey"
            columns: ["to_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_handovers_to_professional_id_fkey"
            columns: ["to_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      care_sessions: {
        Row: {
          check_in_at: string | null
          check_out_at: string | null
          created_at: string
          cycle_id: string
          geo_lat: number | null
          geo_lng: number | null
          id: string
          intercorrencia_notes: string | null
          is_assessment_session: boolean
          pp_unconfirmed_alert_sent_at: string | null
          presence_confirmed_at: string | null
          presence_confirmed_by: string | null
          presence_reminder_sent_at: string | null
          professional_id: string
          scheduled_at: string | null
          session_number: number
          session_reminder_chat_sent_at: string | null
          status: Database["public"]["Enums"]["session_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_in_at?: string | null
          check_out_at?: string | null
          created_at?: string
          cycle_id: string
          geo_lat?: number | null
          geo_lng?: number | null
          id?: string
          intercorrencia_notes?: string | null
          is_assessment_session?: boolean
          pp_unconfirmed_alert_sent_at?: string | null
          presence_confirmed_at?: string | null
          presence_confirmed_by?: string | null
          presence_reminder_sent_at?: string | null
          professional_id: string
          scheduled_at?: string | null
          session_number: number
          session_reminder_chat_sent_at?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          updated_at?: string
        }
        Update: {
          check_in_at?: string | null
          check_out_at?: string | null
          created_at?: string
          cycle_id?: string
          geo_lat?: number | null
          geo_lng?: number | null
          id?: string
          intercorrencia_notes?: string | null
          is_assessment_session?: boolean
          pp_unconfirmed_alert_sent_at?: string | null
          presence_confirmed_at?: string | null
          presence_confirmed_by?: string | null
          presence_reminder_sent_at?: string | null
          professional_id?: string
          scheduled_at?: string | null
          session_number?: number
          session_reminder_chat_sent_at?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_sessions_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_sessions_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_sessions_presence_confirmed_by_fkey"
            columns: ["presence_confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_sessions_presence_confirmed_by_fkey"
            columns: ["presence_confirmed_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_sessions_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_sessions_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      charges: {
        Row: {
          amount_cents: number
          asaas_payment_id: string | null
          assessment_credit_cents: number
          assessment_id: string | null
          boleto_url: string | null
          charge_kind: Database["public"]["Enums"]["charge_kind"]
          created_at: string
          cycle_id: string | null
          demand_id: string | null
          description: string | null
          due_date: string | null
          id: string
          paid_at: string | null
          patient_id: string
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: Database["public"]["Enums"]["payment_status"]
          payment_timing:
            | Database["public"]["Enums"]["cycle_payment_timing"]
            | null
          pix_copy_paste: string | null
          pix_qr_code: string | null
          receipt_storage_path: string | null
          updated_at: string
          wiapy_payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          asaas_payment_id?: string | null
          assessment_credit_cents?: number
          assessment_id?: string | null
          boleto_url?: string | null
          charge_kind?: Database["public"]["Enums"]["charge_kind"]
          created_at?: string
          cycle_id?: string | null
          demand_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          paid_at?: string | null
          patient_id: string
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          payment_timing?:
            | Database["public"]["Enums"]["cycle_payment_timing"]
            | null
          pix_copy_paste?: string | null
          pix_qr_code?: string | null
          receipt_storage_path?: string | null
          updated_at?: string
          wiapy_payment_id?: string | null
        }
        Update: {
          amount_cents?: number
          asaas_payment_id?: string | null
          assessment_credit_cents?: number
          assessment_id?: string | null
          boleto_url?: string | null
          charge_kind?: Database["public"]["Enums"]["charge_kind"]
          created_at?: string
          cycle_id?: string | null
          demand_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          paid_at?: string | null
          patient_id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_status?: Database["public"]["Enums"]["payment_status"]
          payment_timing?:
            | Database["public"]["Enums"]["cycle_payment_timing"]
            | null
          pix_copy_paste?: string | null
          pix_qr_code?: string | null
          receipt_storage_path?: string | null
          updated_at?: string
          wiapy_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "charges_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "initial_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          created_at: string
          id: string
          name: string
          region_id: string
          sp_municipality_id: string | null
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          region_id: string
          sp_municipality_id?: string | null
          state?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          region_id?: string
          sp_municipality_id?: string | null
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "cities_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cities_sp_municipality_id_fkey"
            columns: ["sp_municipality_id"]
            isOneToOne: false
            referencedRelation: "sp_municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_rules: {
        Row: {
          bonus_pp_percent: number
          created_at: string
          id: string
          larsana_percent: number
          pp_class: Database["public"]["Enums"]["pp_class"]
          pp_percent: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_pp_percent?: number
          created_at?: string
          id?: string
          larsana_percent: number
          pp_class: Database["public"]["Enums"]["pp_class"]
          pp_percent: number
          version_id: string
        }
        Update: {
          bonus_pp_percent?: number
          created_at?: string
          id?: string
          larsana_percent?: number
          pp_class?: Database["public"]["Enums"]["pp_class"]
          pp_percent?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_rules_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pricing_matrix_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_sequences: {
        Row: {
          created_at: string
          id: string
          last_sequence: number
          profession: Database["public"]["Enums"]["profession_type"]
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_sequence?: number
          profession: Database["public"]["Enums"]["profession_type"]
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          last_sequence?: number
          profession?: Database["public"]["Enums"]["profession_type"]
          year?: number
        }
        Relationships: []
      }
      contract_templates: {
        Row: {
          annex_i_template: string | null
          content_template: string | null
          created_at: string
          id: string
          is_active: boolean
          profession: Database["public"]["Enums"]["profession_type"]
          title: string
          version: string
        }
        ComputedFields: never
        Insert: {
          annex_i_template?: string | null
          content_template?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          profession: Database["public"]["Enums"]["profession_type"]
          title: string
          version?: string
        }
        Update: {
          annex_i_template?: string | null
          content_template?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          profession?: Database["public"]["Enums"]["profession_type"]
          title?: string
          version?: string
        }
        Relationships: []
      }
      contracts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          contract_number: string
          created_at: string
          generated_pdf_path: string | null
          id: string
          professional_id: string
          signed_at: string | null
          signed_pdf_path: string | null
          status: Database["public"]["Enums"]["contract_status"]
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          contract_number: string
          created_at?: string
          generated_pdf_path?: string | null
          id?: string
          professional_id: string
          signed_at?: string | null
          signed_pdf_path?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          contract_number?: string
          created_at?: string
          generated_pdf_path?: string | null
          id?: string
          professional_id?: string
          signed_at?: string | null
          signed_pdf_path?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      credentialing_workflow_log: {
        Row: {
          changed_at: string
          changed_by: string | null
          from_status:
            | Database["public"]["Enums"]["credentialing_status"]
            | null
          id: string
          notes: string | null
          professional_id: string
          to_status: Database["public"]["Enums"]["credentialing_status"]
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          from_status?:
            | Database["public"]["Enums"]["credentialing_status"]
            | null
          id?: string
          notes?: string | null
          professional_id: string
          to_status: Database["public"]["Enums"]["credentialing_status"]
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          from_status?:
            | Database["public"]["Enums"]["credentialing_status"]
            | null
          id?: string
          notes?: string | null
          professional_id?: string
          to_status?: Database["public"]["Enums"]["credentialing_status"]
        }
        Relationships: [
          {
            foreignKeyName: "credentialing_workflow_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credentialing_workflow_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credentialing_workflow_log_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credentialing_workflow_log_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_intermediation_invoices: {
        Row: {
          amount_cents: number
          closure_id: string | null
          created_at: string
          cycle_id: string
          id: string
          patient_document: string | null
          receipt_path: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          closure_id?: string | null
          created_at?: string
          cycle_id: string
          id?: string
          patient_document?: string | null
          receipt_path?: string | null
          status?: string
        }
        Update: {
          amount_cents?: number
          closure_id?: string | null
          created_at?: string
          cycle_id?: string
          id?: string
          patient_document?: string | null
          receipt_path?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cycle_intermediation_invoices_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_intermediation_invoices_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_legal_acceptances: {
        Row: {
          accepted_at: string
          accepted_by: string
          cycle_id: string
          discount_cents: number | null
          id: string
          ip_address: unknown
          patient_id: string
          payment_terms: string | null
          session_count: number | null
          term_id: string
          total_cents: number | null
          unit_price_cents: number | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          accepted_by: string
          cycle_id: string
          discount_cents?: number | null
          id?: string
          ip_address?: unknown
          patient_id: string
          payment_terms?: string | null
          session_count?: number | null
          term_id: string
          total_cents?: number | null
          unit_price_cents?: number | null
          user_agent?: string | null
        }
        Update: {
          accepted_at?: string
          accepted_by?: string
          cycle_id?: string
          discount_cents?: number | null
          id?: string
          ip_address?: unknown
          patient_id?: string
          payment_terms?: string | null
          session_count?: number | null
          term_id?: string
          total_cents?: number | null
          unit_price_cents?: number | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cycle_legal_acceptances_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_legal_acceptances_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_legal_acceptances_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_legal_acceptances_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_legal_acceptances_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_legal_acceptances_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_legal_acceptances_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "legal_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      deluma_exports: {
        Row: {
          file_name: string | null
          file_path: string | null
          generated_at: string
          generated_by: string | null
          id: string
          metadata: NonNullable<Json>
          reference_month: string
        }
        ComputedFields: never
        Insert: {
          file_name?: string | null
          file_path?: string | null
          generated_at?: string
          generated_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reference_month: string
        }
        Update: {
          file_name?: string | null
          file_path?: string | null
          generated_at?: string
          generated_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reference_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "deluma_exports_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deluma_exports_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      demand_commercial_snapshots: {
        Row: {
          accepted_at: string
          accepted_by: string
          base_amount_cents: number | null
          demand_id: string
          id: string
          ip_address: unknown
          patente: string | null
          professional_id: string
          repasse_pct: number | null
          term_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          accepted_by: string
          base_amount_cents?: number | null
          demand_id: string
          id?: string
          ip_address?: unknown
          patente?: string | null
          professional_id: string
          repasse_pct?: number | null
          term_id: string
          user_agent?: string | null
        }
        Update: {
          accepted_at?: string
          accepted_by?: string
          base_amount_cents?: number | null
          demand_id?: string
          id?: string
          ip_address?: unknown
          patente?: string | null
          professional_id?: string
          repasse_pct?: number | null
          term_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "demand_commercial_snapshots_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_commercial_snapshots_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_commercial_snapshots_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_commercial_snapshots_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_commercial_snapshots_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_commercial_snapshots_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "legal_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      demand_responses: {
        Row: {
          decline_reason: string | null
          demand_id: string
          id: string
          professional_id: string
          responded_at: string
          response: Database["public"]["Enums"]["demand_response_type"]
        }
        ComputedFields: never
        Insert: {
          decline_reason?: string | null
          demand_id: string
          id?: string
          professional_id: string
          responded_at?: string
          response: Database["public"]["Enums"]["demand_response_type"]
        }
        Update: {
          decline_reason?: string | null
          demand_id?: string
          id?: string
          professional_id?: string
          responded_at?: string
          response?: Database["public"]["Enums"]["demand_response_type"]
        }
        Relationships: [
          {
            foreignKeyName: "demand_responses_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_responses_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demand_responses_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      demands: {
        Row: {
          address_id: string | null
          assigned_professional_id: string | null
          created_at: string
          cycle_id: string | null
          demand_type: Database["public"]["Enums"]["demand_type"]
          id: string
          notes: string | null
          patient_id: string
          region_id: string | null
          request_source: Database["public"]["Enums"]["demand_request_source"]
          required_profession: Database["public"]["Enums"]["profession_type"]
          reschedule_request_id: string | null
          session_id: string | null
          status: Database["public"]["Enums"]["demand_status"]
          technical_category:
            | Database["public"]["Enums"]["pp_technical_category"]
            | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          assigned_professional_id?: string | null
          created_at?: string
          cycle_id?: string | null
          demand_type?: Database["public"]["Enums"]["demand_type"]
          id?: string
          notes?: string | null
          patient_id: string
          region_id?: string | null
          request_source?: Database["public"]["Enums"]["demand_request_source"]
          required_profession?: Database["public"]["Enums"]["profession_type"]
          reschedule_request_id?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["demand_status"]
          technical_category?:
            | Database["public"]["Enums"]["pp_technical_category"]
            | null
          updated_at?: string
        }
        Update: {
          address_id?: string | null
          assigned_professional_id?: string | null
          created_at?: string
          cycle_id?: string | null
          demand_type?: Database["public"]["Enums"]["demand_type"]
          id?: string
          notes?: string | null
          patient_id?: string
          region_id?: string | null
          request_source?: Database["public"]["Enums"]["demand_request_source"]
          required_profession?: Database["public"]["Enums"]["profession_type"]
          reschedule_request_id?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["demand_status"]
          technical_category?:
            | Database["public"]["Enums"]["pp_technical_category"]
            | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demands_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "patient_addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_reschedule_request_id_fkey"
            columns: ["reschedule_request_id"]
            isOneToOne: false
            referencedRelation: "session_reschedule_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demands_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      digital_acceptances: {
        Row: {
          accepted_at: string
          acceptor_role: Database["public"]["Enums"]["user_role"]
          acceptor_user_id: string
          context_id: string | null
          context_type:
            | Database["public"]["Enums"]["legal_acceptance_context"]
            | null
          id: string
          ip_address: unknown
          patient_id: string | null
          professional_id: string | null
          term_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          acceptor_role: Database["public"]["Enums"]["user_role"]
          acceptor_user_id: string
          context_id?: string | null
          context_type?:
            | Database["public"]["Enums"]["legal_acceptance_context"]
            | null
          id?: string
          ip_address?: unknown
          patient_id?: string | null
          professional_id?: string | null
          term_id: string
          user_agent?: string | null
        }
        Update: {
          accepted_at?: string
          acceptor_role?: Database["public"]["Enums"]["user_role"]
          acceptor_user_id?: string
          context_id?: string | null
          context_type?:
            | Database["public"]["Enums"]["legal_acceptance_context"]
            | null
          id?: string
          ip_address?: unknown
          patient_id?: string | null
          professional_id?: string | null
          term_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "digital_acceptances_acceptor_user_id_fkey"
            columns: ["acceptor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_acceptances_acceptor_user_id_fkey"
            columns: ["acceptor_user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_acceptances_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_acceptances_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_acceptances_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_acceptances_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_acceptances_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "legal_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_closures: {
        Row: {
          completed_amount_cents: number
          created_at: string
          created_by: string | null
          cycle_id: string
          family_refund_amount_cents: number
          gross_cycle_amount_cents: number
          id: string
          larsana_commission_amount_cents: number
          larsana_percentage: number
          operational_fee_cents: number
          pause_type: Database["public"]["Enums"]["pause_type"]
          pp_percentage: number
          pp_release_amount_cents: number
          remaining_amount_cents: number
          sessions_completed: number
          sessions_contracted: number
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completed_amount_cents: number
          created_at?: string
          created_by?: string | null
          cycle_id: string
          family_refund_amount_cents?: number
          gross_cycle_amount_cents: number
          id?: string
          larsana_commission_amount_cents: number
          larsana_percentage: number
          operational_fee_cents?: number
          pause_type?: Database["public"]["Enums"]["pause_type"]
          pp_percentage: number
          pp_release_amount_cents: number
          remaining_amount_cents: number
          sessions_completed: number
          sessions_contracted: number
          snapshot?: NonNullable<Json>
        }
        Update: {
          completed_amount_cents?: number
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          family_refund_amount_cents?: number
          gross_cycle_amount_cents?: number
          id?: string
          larsana_commission_amount_cents?: number
          larsana_percentage?: number
          operational_fee_cents?: number
          pause_type?: Database["public"]["Enums"]["pause_type"]
          pp_percentage?: number
          pp_release_amount_cents?: number
          remaining_amount_cents?: number
          sessions_completed?: number
          sessions_contracted?: number
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "financial_closures_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_closures_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_closures_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_closures_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_ledger: {
        Row: {
          amount_cents: number
          closure_id: string | null
          created_at: string
          cycle_id: string
          entry_type: Database["public"]["Enums"]["financial_ledger_entry_type"]
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          closure_id?: string | null
          created_at?: string
          cycle_id: string
          entry_type: Database["public"]["Enums"]["financial_ledger_entry_type"]
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          amount_cents?: number
          closure_id?: string | null
          created_at?: string
          cycle_id?: string
          entry_type?: Database["public"]["Enums"]["financial_ledger_entry_type"]
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "financial_ledger_closure_id_fkey"
            columns: ["closure_id"]
            isOneToOne: false
            referencedRelation: "financial_closures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_ledger_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_ledger_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      first_month_retention_rules: {
        Row: {
          created_at: string
          id: string
          larsana_percent: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          larsana_percent?: number
          version_id: string
        }
        Update: {
          created_at?: string
          id?: string
          larsana_percent?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "first_month_retention_rules_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: true
            referencedRelation: "pricing_matrix_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      initial_assessments: {
        Row: {
          accepted_weekly_frequency: number | null
          clinical_content: string | null
          comorbidities: string | null
          created_at: string
          crefito_number: string
          evaluator_professional_id: string
          family_response: Database["public"]["Enums"]["family_response"] | null
          functionality: string
          id: string
          level_change_review_status: Database["public"]["Enums"]["assessment_level_review_status"]
          level_confirmed: boolean
          mobility: string
          patient_id: string
          patient_level_change_reason: string | null
          patient_occupation: string | null
          primary_diagnosis: string
          prior_conditions: NonNullable<Json>
          proposal_sent_at: string | null
          proposed_patient_level: Database["public"]["Enums"]["patient_level"]
          proposed_session_count: number
          proposed_weekly_frequency: number
          requested_patient_level:
            | Database["public"]["Enums"]["patient_level"]
            | null
          responded_at: string | null
          responded_by_user_id: string | null
          response_deadline_at: string | null
          status: Database["public"]["Enums"]["assessment_status"]
          suggested_patient_level: Database["public"]["Enums"]["patient_level"]
          suggested_weekly_frequency: number | null
          surgeries: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_weekly_frequency?: number | null
          clinical_content?: string | null
          comorbidities?: string | null
          created_at?: string
          crefito_number: string
          evaluator_professional_id: string
          family_response?:
            | Database["public"]["Enums"]["family_response"]
            | null
          functionality?: string
          id?: string
          level_change_review_status?: Database["public"]["Enums"]["assessment_level_review_status"]
          level_confirmed?: boolean
          mobility: string
          patient_id: string
          patient_level_change_reason?: string | null
          patient_occupation?: string | null
          primary_diagnosis: string
          prior_conditions?: NonNullable<Json>
          proposal_sent_at?: string | null
          proposed_patient_level: Database["public"]["Enums"]["patient_level"]
          proposed_session_count: number
          proposed_weekly_frequency: number
          requested_patient_level?:
            | Database["public"]["Enums"]["patient_level"]
            | null
          responded_at?: string | null
          responded_by_user_id?: string | null
          response_deadline_at?: string | null
          status?: Database["public"]["Enums"]["assessment_status"]
          suggested_patient_level: Database["public"]["Enums"]["patient_level"]
          suggested_weekly_frequency?: number | null
          surgeries?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          accepted_weekly_frequency?: number | null
          clinical_content?: string | null
          comorbidities?: string | null
          created_at?: string
          crefito_number?: string
          evaluator_professional_id?: string
          family_response?:
            | Database["public"]["Enums"]["family_response"]
            | null
          functionality?: string
          id?: string
          level_change_review_status?: Database["public"]["Enums"]["assessment_level_review_status"]
          level_confirmed?: boolean
          mobility?: string
          patient_id?: string
          patient_level_change_reason?: string | null
          patient_occupation?: string | null
          primary_diagnosis?: string
          prior_conditions?: NonNullable<Json>
          proposal_sent_at?: string | null
          proposed_patient_level?: Database["public"]["Enums"]["patient_level"]
          proposed_session_count?: number
          proposed_weekly_frequency?: number
          requested_patient_level?:
            | Database["public"]["Enums"]["patient_level"]
            | null
          responded_at?: string | null
          responded_by_user_id?: string | null
          response_deadline_at?: string | null
          status?: Database["public"]["Enums"]["assessment_status"]
          suggested_patient_level?: Database["public"]["Enums"]["patient_level"]
          suggested_weekly_frequency?: number | null
          surgeries?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "initial_assessments_evaluator_professional_id_fkey"
            columns: ["evaluator_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "initial_assessments_evaluator_professional_id_fkey"
            columns: ["evaluator_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "initial_assessments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "initial_assessments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "initial_assessments_responded_by_user_id_fkey"
            columns: ["responded_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "initial_assessments_responded_by_user_id_fkey"
            columns: ["responded_by_user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_expenses: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          expense_type: string
          id: string
          notes: string | null
          reference_month: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          expense_type: string
          id?: string
          notes?: string | null
          reference_month: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          expense_type?: string
          id?: string
          notes?: string | null
          reference_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "internal_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internal_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_categories: {
        Row: {
          catalog_status: string
          code: string
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          catalog_status?: string
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          catalog_status?: string
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      larsanapill_challenge_enrollments: {
        Row: {
          created_at: string
          experience_type: string
          id: string
          patient_id: string
          plan_id: string
          started_at: string
          status: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experience_type?: string
          id?: string
          patient_id: string
          plan_id: string
          started_at?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          experience_type?: string
          id?: string
          patient_id?: string
          plan_id?: string
          started_at?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "larsanapill_challenge_enrollments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_challenge_enrollments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_challenge_enrollments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_challenge_events: {
        Row: {
          content_id: string | null
          created_at: string
          day_index: number | null
          enrollment_id: string
          event_type: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          created_at?: string
          day_index?: number | null
          enrollment_id: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
        }
        Update: {
          content_id?: string | null
          created_at?: string
          day_index?: number | null
          enrollment_id?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "larsanapill_challenge_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_challenge_events_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_challenge_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_content_progress: {
        Row: {
          completed_at: string | null
          content_id: string
          id: string
          last_position_seconds: number
          patient_id: string
          progress_percent: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          content_id: string
          id?: string
          last_position_seconds?: number
          patient_id: string
          progress_percent?: number
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          content_id?: string
          id?: string
          last_position_seconds?: number
          patient_id?: string
          progress_percent?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "larsanapill_content_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_content_progress_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_content_progress_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_contents: {
        Row: {
          category_id: string
          content: string | null
          content_type: Database["public"]["Enums"]["academy_content_type"]
          created_at: string
          description: string | null
          duration_seconds: number | null
          id: string
          is_published: boolean
          metadata: NonNullable<Json>
          slug: string
          sort_order: number
          storage_path: string | null
          title: string
          updated_at: string
          video_external_id: string | null
          video_provider: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          content?: string | null
          content_type?: Database["public"]["Enums"]["academy_content_type"]
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          is_published?: boolean
          metadata?: NonNullable<Json>
          slug: string
          sort_order?: number
          storage_path?: string | null
          title: string
          updated_at?: string
          video_external_id?: string | null
          video_provider?: string
        }
        Update: {
          category_id?: string
          content?: string | null
          content_type?: Database["public"]["Enums"]["academy_content_type"]
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          is_published?: boolean
          metadata?: NonNullable<Json>
          slug?: string
          sort_order?: number
          storage_path?: string | null
          title?: string
          updated_at?: string
          video_external_id?: string | null
          video_provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "larsanapill_contents_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_plan_progress: {
        Row: {
          completed_at: string
          completion_proof: string | null
          day_index: number
          id: string
          patient_id: string
          plan_id: string
          selfie_post_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          completion_proof?: string | null
          day_index: number
          id?: string
          patient_id: string
          plan_id: string
          selfie_post_id?: string | null
        }
        Update: {
          completed_at?: string
          completion_proof?: string | null
          day_index?: number
          id?: string
          patient_id?: string
          plan_id?: string
          selfie_post_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "larsanapill_plan_progress_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_plan_progress_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_plan_progress_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_weekly_plan_days: {
        Row: {
          content_id: string | null
          day_index: number
          id: string
          instructions: string | null
          plan_id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          day_index: number
          id?: string
          instructions?: string | null
          plan_id: string
          sort_order?: number
          title: string
        }
        Update: {
          content_id?: string | null
          day_index?: number
          id?: string
          instructions?: string | null
          plan_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "larsanapill_weekly_plan_days_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "larsanapill_weekly_plan_days_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      larsanapill_weekly_plans: {
        Row: {
          catalog_status: string
          code: string
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          metadata: NonNullable<Json>
          minutes_per_session: number
          sessions_per_week: number
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          catalog_status?: string
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          metadata?: NonNullable<Json>
          minutes_per_session?: number
          sessions_per_week?: number
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          catalog_status?: string
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          metadata?: NonNullable<Json>
          minutes_per_session?: number
          sessions_per_week?: number
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      legal_terms: {
        Row: {
          acceptance_mode: Database["public"]["Enums"]["legal_acceptance_mode"]
          content: string | null
          created_at: string
          effective_at: string | null
          id: string
          is_current: boolean
          profile: Database["public"]["Enums"]["legal_term_profile"] | null
          published_at: string
          requires_reaccept: boolean
          status: Database["public"]["Enums"]["legal_term_status"]
          storage_path: string | null
          term_type: Database["public"]["Enums"]["legal_term_type"]
          title: string
          version: string
        }
        ComputedFields: never
        Insert: {
          acceptance_mode?: Database["public"]["Enums"]["legal_acceptance_mode"]
          content?: string | null
          created_at?: string
          effective_at?: string | null
          id?: string
          is_current?: boolean
          profile?: Database["public"]["Enums"]["legal_term_profile"] | null
          published_at?: string
          requires_reaccept?: boolean
          status?: Database["public"]["Enums"]["legal_term_status"]
          storage_path?: string | null
          term_type: Database["public"]["Enums"]["legal_term_type"]
          title: string
          version: string
        }
        Update: {
          acceptance_mode?: Database["public"]["Enums"]["legal_acceptance_mode"]
          content?: string | null
          created_at?: string
          effective_at?: string | null
          id?: string
          is_current?: boolean
          profile?: Database["public"]["Enums"]["legal_term_profile"] | null
          published_at?: string
          requires_reaccept?: boolean
          status?: Database["public"]["Enums"]["legal_term_status"]
          storage_path?: string | null
          term_type?: Database["public"]["Enums"]["legal_term_type"]
          title?: string
          version?: string
        }
        Relationships: []
      }
      lgpd_requests: {
        Row: {
          created_at: string
          details: string | null
          id: string
          request_type: Database["public"]["Enums"]["lgpd_request_type"]
          requester_user_id: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["lgpd_request_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          request_type: Database["public"]["Enums"]["lgpd_request_type"]
          requester_user_id: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["lgpd_request_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          request_type?: Database["public"]["Enums"]["lgpd_request_type"]
          requester_user_id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["lgpd_request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lgpd_requests_requester_user_id_fkey"
            columns: ["requester_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lgpd_requests_requester_user_id_fkey"
            columns: ["requester_user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_record_access_log: {
        Row: {
          accessed_at: string
          accessed_by: string
          id: string
          medical_record_id: string
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          accessed_by: string
          id?: string
          medical_record_id: string
        }
        Update: {
          accessed_at?: string
          accessed_by?: string
          id?: string
          medical_record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_record_access_log_accessed_by_fkey"
            columns: ["accessed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_record_access_log_accessed_by_fkey"
            columns: ["accessed_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_record_access_log_medical_record_id_fkey"
            columns: ["medical_record_id"]
            isOneToOne: false
            referencedRelation: "medical_records"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_record_attachments: {
        Row: {
          attachment_type: string | null
          created_at: string
          file_name: string | null
          id: string
          medical_record_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          attachment_type?: string | null
          created_at?: string
          file_name?: string | null
          id?: string
          medical_record_id: string
          storage_path: string
        }
        Update: {
          attachment_type?: string | null
          created_at?: string
          file_name?: string | null
          id?: string
          medical_record_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_record_attachments_medical_record_id_fkey"
            columns: ["medical_record_id"]
            isOneToOne: false
            referencedRelation: "medical_records"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_record_versions: {
        Row: {
          content_richtext: string | null
          edited_at: string
          edited_by: string | null
          id: string
          medical_record_id: string
        }
        ComputedFields: never
        Insert: {
          content_richtext?: string | null
          edited_at?: string
          edited_by?: string | null
          id?: string
          medical_record_id: string
        }
        Update: {
          content_richtext?: string | null
          edited_at?: string
          edited_by?: string | null
          id?: string
          medical_record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_record_versions_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_record_versions_edited_by_fkey"
            columns: ["edited_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_record_versions_medical_record_id_fkey"
            columns: ["medical_record_id"]
            isOneToOne: false
            referencedRelation: "medical_records"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_records: {
        Row: {
          alert_24h_at: string | null
          alert_24h_triggered: boolean
          content_richtext: string | null
          created_at: string
          crefito_number: string
          cycle_id: string | null
          definitive_deadline_at: string | null
          id: string
          patient_id: string
          professional_id: string
          record_type: Database["public"]["Enums"]["medical_record_type"]
          recorded_at: string
          session_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_24h_at?: string | null
          alert_24h_triggered?: boolean
          content_richtext?: string | null
          created_at?: string
          crefito_number: string
          cycle_id?: string | null
          definitive_deadline_at?: string | null
          id?: string
          patient_id: string
          professional_id: string
          record_type?: Database["public"]["Enums"]["medical_record_type"]
          recorded_at?: string
          session_id?: string | null
          updated_at?: string
        }
        Update: {
          alert_24h_at?: string | null
          alert_24h_triggered?: boolean
          content_richtext?: string | null
          created_at?: string
          crefito_number?: string
          cycle_id?: string | null
          definitive_deadline_at?: string | null
          id?: string
          patient_id?: string
          professional_id?: string
          record_type?: Database["public"]["Enums"]["medical_record_type"]
          recorded_at?: string
          session_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_records_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      neighborhoods: {
        Row: {
          city_id: string
          created_at: string
          id: string
          name: string
          sp_neighborhood_id: string | null
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          name: string
          sp_neighborhood_id?: string | null
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          name?: string
          sp_neighborhood_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "neighborhoods_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "neighborhoods_sp_neighborhood_id_fkey"
            columns: ["sp_neighborhood_id"]
            isOneToOne: false
            referencedRelation: "sp_neighborhoods"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          payload: NonNullable<Json>
          read_at: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          title: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_surveys: {
        Row: {
          comment: string | null
          cycle_id: string
          id: string
          rated_entity_id: string | null
          rated_entity_type: Database["public"]["Enums"]["nps_rated_entity_type"]
          rater_type: Database["public"]["Enums"]["nps_rater_type"]
          rater_user_id: string | null
          score: number
          session_id: string | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          cycle_id: string
          id?: string
          rated_entity_id?: string | null
          rated_entity_type: Database["public"]["Enums"]["nps_rated_entity_type"]
          rater_type: Database["public"]["Enums"]["nps_rater_type"]
          rater_user_id?: string | null
          score: number
          session_id?: string | null
          submitted_at?: string
        }
        Update: {
          comment?: string | null
          cycle_id?: string
          id?: string
          rated_entity_id?: string | null
          rated_entity_type?: Database["public"]["Enums"]["nps_rated_entity_type"]
          rater_type?: Database["public"]["Enums"]["nps_rater_type"]
          rater_user_id?: string | null
          score?: number
          session_id?: string | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nps_surveys_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_surveys_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_surveys_rater_user_id_fkey"
            columns: ["rater_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_surveys_rater_user_id_fkey"
            columns: ["rater_user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_surveys_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      operational_alerts: {
        Row: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          entity_id: string
          entity_type: string
          id: string
          message: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: Database["public"]["Enums"]["alert_severity"]
          title: string
          triggered_at: string
        }
        ComputedFields: never
        Insert: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          entity_id: string
          entity_type: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
          title: string
          triggered_at?: string
        }
        Update: {
          alert_type?: Database["public"]["Enums"]["alert_type"]
          entity_id?: string
          entity_type?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
          title?: string
          triggered_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "operational_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operational_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_addresses: {
        Row: {
          city_id: string | null
          city_name: string | null
          complement: string | null
          created_at: string
          full_address: string
          id: string
          is_primary: boolean
          latitude: number | null
          longitude: number | null
          neighborhood: string | null
          number: string | null
          patient_id: string
          postal_code: string | null
          state_code: string | null
          street: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_id?: string | null
          city_name?: string | null
          complement?: string | null
          created_at?: string
          full_address: string
          id?: string
          is_primary?: boolean
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string | null
          number?: string | null
          patient_id: string
          postal_code?: string | null
          state_code?: string | null
          street?: string | null
          updated_at?: string
        }
        Update: {
          city_id?: string | null
          city_name?: string | null
          complement?: string | null
          created_at?: string
          full_address?: string
          id?: string
          is_primary?: boolean
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string | null
          number?: string | null
          patient_id?: string
          postal_code?: string | null
          state_code?: string | null
          street?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_addresses_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_addresses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_addresses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          sender_role: string
          template_code: string | null
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          sender_role: string
          template_code?: string | null
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          sender_role?: string
          template_code?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "patient_chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_chat_threads: {
        Row: {
          created_at: string
          id: string
          last_read_at: string | null
          patient_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_read_at?: string | null
          patient_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_read_at?: string | null
          patient_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_chat_threads_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_chat_threads_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_chat_threads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_chat_threads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_documents: {
        Row: {
          created_at: string
          document_type: Database["public"]["Enums"]["patient_document_type"]
          file_name: string | null
          id: string
          patient_id: string
          source_url: string | null
          storage_path: string | null
          uploaded_by: string | null
          visible_to_pp: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_type?: Database["public"]["Enums"]["patient_document_type"]
          file_name?: string | null
          id?: string
          patient_id: string
          source_url?: string | null
          storage_path?: string | null
          uploaded_by?: string | null
          visible_to_pp?: boolean
        }
        Update: {
          created_at?: string
          document_type?: Database["public"]["Enums"]["patient_document_type"]
          file_name?: string | null
          id?: string
          patient_id?: string
          source_url?: string | null
          storage_path?: string | null
          uploaded_by?: string | null
          visible_to_pp?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "patient_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_receipts: {
        Row: {
          charge_id: string
          cycle_id: string | null
          id: string
          issued_at: string
          receipt_kind:
            | Database["public"]["Enums"]["patient_receipt_kind"]
            | null
          storage_path: string | null
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          cycle_id?: string | null
          id?: string
          issued_at?: string
          receipt_kind?:
            | Database["public"]["Enums"]["patient_receipt_kind"]
            | null
          storage_path?: string | null
          template_id?: string | null
        }
        Update: {
          charge_id?: string
          cycle_id?: string | null
          id?: string
          issued_at?: string
          receipt_kind?:
            | Database["public"]["Enums"]["patient_receipt_kind"]
            | null
          storage_path?: string | null
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_receipts_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_receipts_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges_patient"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_receipts_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_receipts_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_receipts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "receipt_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_representation_links: {
        Row: {
          accepted_at: string
          id: string
          ip_address: unknown
          kind: Database["public"]["Enums"]["patient_representation_kind"]
          patient_id: string
          profile_id: string
          revoked_at: string | null
          scope_description: string | null
          term_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          ip_address?: unknown
          kind: Database["public"]["Enums"]["patient_representation_kind"]
          patient_id: string
          profile_id: string
          revoked_at?: string | null
          scope_description?: string | null
          term_id?: string | null
          user_agent?: string | null
        }
        Update: {
          accepted_at?: string
          id?: string
          ip_address?: unknown
          kind?: Database["public"]["Enums"]["patient_representation_kind"]
          patient_id?: string
          profile_id?: string
          revoked_at?: string | null
          scope_description?: string | null
          term_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_representation_links_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_representation_links_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_representation_links_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_representation_links_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_representation_links_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "legal_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_responsibles: {
        Row: {
          backup_phone: string | null
          cpf: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_primary: boolean
          patient_id: string
          phone: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          backup_phone?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          is_primary?: boolean
          patient_id: string
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          backup_phone?: string | null
          cpf?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_primary?: boolean
          patient_id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_responsibles_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_responsibles_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_responsibles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_responsibles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_waitlist: {
        Row: {
          city_name: string | null
          contacted_at: string | null
          created_at: string
          created_by_user_id: string | null
          id: string
          notes: string | null
          patient_id: string
          region_id: string | null
          state_code: string | null
          status: Database["public"]["Enums"]["patient_waitlist_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_name?: string | null
          contacted_at?: string | null
          created_at?: string
          created_by_user_id?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          region_id?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["patient_waitlist_status"]
          updated_at?: string
        }
        Update: {
          city_name?: string | null
          contacted_at?: string | null
          created_at?: string
          created_by_user_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          region_id?: string | null
          state_code?: string | null
          status?: Database["public"]["Enums"]["patient_waitlist_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_waitlist_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_waitlist_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_waitlist_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_waitlist_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_waitlist_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          allocated_professional_id: string | null
          asaas_customer_id: string | null
          assessment_fee_paid_charge_id: string | null
          attendance_period:
            | Database["public"]["Enums"]["patient_attendance_period"]
            | null
          birth_date: string | null
          birth_place: string | null
          care_status: Database["public"]["Enums"]["patient_care_status"]
          city_id: string | null
          clinical_summary: string | null
          cpf: string | null
          created_at: string
          death_date: string | null
          diagnostic_hypothesis: string | null
          full_name: string
          gender: Database["public"]["Enums"]["patient_gender"] | null
          id: string
          is_active: boolean
          is_data_complete: boolean
          is_valor_social: boolean
          last_session_at: string | null
          marital_status:
            | Database["public"]["Enums"]["patient_marital_status"]
            | null
          occupation: string | null
          patient_level: Database["public"]["Enums"]["patient_level"]
          payment_timing: Database["public"]["Enums"]["cycle_payment_timing"]
          referral_source:
            | Database["public"]["Enums"]["patient_referral_source"]
            | null
          region_id: string | null
          sex: Database["public"]["Enums"]["patient_sex"] | null
          suggested_weekly_frequency: number | null
          technical_category:
            | Database["public"]["Enums"]["pp_technical_category"]
            | null
          updated_at: string
          valor_social_amount_cents: number | null
          valor_social_approved_by: string | null
        }
        ComputedFields: never
        Insert: {
          allocated_professional_id?: string | null
          asaas_customer_id?: string | null
          assessment_fee_paid_charge_id?: string | null
          attendance_period?:
            | Database["public"]["Enums"]["patient_attendance_period"]
            | null
          birth_date?: string | null
          birth_place?: string | null
          care_status?: Database["public"]["Enums"]["patient_care_status"]
          city_id?: string | null
          clinical_summary?: string | null
          cpf?: string | null
          created_at?: string
          death_date?: string | null
          diagnostic_hypothesis?: string | null
          full_name: string
          gender?: Database["public"]["Enums"]["patient_gender"] | null
          id?: string
          is_active?: boolean
          is_data_complete?: boolean
          is_valor_social?: boolean
          last_session_at?: string | null
          marital_status?:
            | Database["public"]["Enums"]["patient_marital_status"]
            | null
          occupation?: string | null
          patient_level?: Database["public"]["Enums"]["patient_level"]
          payment_timing?: Database["public"]["Enums"]["cycle_payment_timing"]
          referral_source?:
            | Database["public"]["Enums"]["patient_referral_source"]
            | null
          region_id?: string | null
          sex?: Database["public"]["Enums"]["patient_sex"] | null
          suggested_weekly_frequency?: number | null
          technical_category?:
            | Database["public"]["Enums"]["pp_technical_category"]
            | null
          updated_at?: string
          valor_social_amount_cents?: number | null
          valor_social_approved_by?: string | null
        }
        Update: {
          allocated_professional_id?: string | null
          asaas_customer_id?: string | null
          assessment_fee_paid_charge_id?: string | null
          attendance_period?:
            | Database["public"]["Enums"]["patient_attendance_period"]
            | null
          birth_date?: string | null
          birth_place?: string | null
          care_status?: Database["public"]["Enums"]["patient_care_status"]
          city_id?: string | null
          clinical_summary?: string | null
          cpf?: string | null
          created_at?: string
          death_date?: string | null
          diagnostic_hypothesis?: string | null
          full_name?: string
          gender?: Database["public"]["Enums"]["patient_gender"] | null
          id?: string
          is_active?: boolean
          is_data_complete?: boolean
          is_valor_social?: boolean
          last_session_at?: string | null
          marital_status?:
            | Database["public"]["Enums"]["patient_marital_status"]
            | null
          occupation?: string | null
          patient_level?: Database["public"]["Enums"]["patient_level"]
          payment_timing?: Database["public"]["Enums"]["cycle_payment_timing"]
          referral_source?:
            | Database["public"]["Enums"]["patient_referral_source"]
            | null
          region_id?: string | null
          sex?: Database["public"]["Enums"]["patient_sex"] | null
          suggested_weekly_frequency?: number | null
          technical_category?:
            | Database["public"]["Enums"]["pp_technical_category"]
            | null
          updated_at?: string
          valor_social_amount_cents?: number | null
          valor_social_approved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_allocated_professional_id_fkey"
            columns: ["allocated_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_allocated_professional_id_fkey"
            columns: ["allocated_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_assessment_fee_paid_charge_id_fkey"
            columns: ["assessment_fee_paid_charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_assessment_fee_paid_charge_id_fkey"
            columns: ["assessment_fee_paid_charge_id"]
            isOneToOne: false
            referencedRelation: "charges_patient"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_valor_social_approved_by_fkey"
            columns: ["valor_social_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_valor_social_approved_by_fkey"
            columns: ["valor_social_approved_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pause_events: {
        Row: {
          admin_decision: string | null
          closed_at: string | null
          created_at: string
          cycle_id: string
          financial_closure_id: string | null
          id: string
          initiated_by: string | null
          justification: string | null
          patient_id: string
          pause_type: Database["public"]["Enums"]["pause_type"]
          treatment_pause_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_decision?: string | null
          closed_at?: string | null
          created_at?: string
          cycle_id: string
          financial_closure_id?: string | null
          id?: string
          initiated_by?: string | null
          justification?: string | null
          patient_id: string
          pause_type: Database["public"]["Enums"]["pause_type"]
          treatment_pause_id?: string | null
        }
        Update: {
          admin_decision?: string | null
          closed_at?: string | null
          created_at?: string
          cycle_id?: string
          financial_closure_id?: string | null
          id?: string
          initiated_by?: string | null
          justification?: string | null
          patient_id?: string
          pause_type?: Database["public"]["Enums"]["pause_type"]
          treatment_pause_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pause_events_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_financial_closure_id_fkey"
            columns: ["financial_closure_id"]
            isOneToOne: false
            referencedRelation: "financial_closures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pause_events_treatment_pause_id_fkey"
            columns: ["treatment_pause_id"]
            isOneToOne: false
            referencedRelation: "treatment_pauses"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_events: {
        Row: {
          asaas_event_id: string | null
          asaas_event_type: string
          asaas_payment_id: string | null
          asaas_transfer_id: string | null
          created_at: string
          error_message: string | null
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_event_id?: string | null
          asaas_event_type: string
          asaas_payment_id?: string | null
          asaas_transfer_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          payload: NonNullable<Json>
          processed_at?: string | null
        }
        Update: {
          asaas_event_id?: string | null
          asaas_event_type?: string
          asaas_payment_id?: string | null
          asaas_transfer_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
        }
        Relationships: []
      }
      pill_entitlements: {
        Row: {
          granted_at: string
          id: string
          order_id: string | null
          patient_id: string
          plan_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          id?: string
          order_id?: string | null
          patient_id: string
          plan_id: string
          product_id: string
        }
        Update: {
          granted_at?: string
          id?: string
          order_id?: string | null
          patient_id?: string
          plan_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pill_entitlements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pill_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_entitlements_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_entitlements_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_entitlements_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_entitlements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "pill_products"
            referencedColumns: ["id"]
          },
        ]
      }
      pill_guest_checkout_tokens: {
        Row: {
          charge_id: string
          created_at: string
          expires_at: string
          id: string
          lead_id: string | null
          order_id: string
          patient_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          charge_id: string
          created_at?: string
          expires_at?: string
          id?: string
          lead_id?: string | null
          order_id: string
          patient_id: string
          token: string
        }
        Update: {
          charge_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          lead_id?: string | null
          order_id?: string
          patient_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "pill_guest_checkout_tokens_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_guest_checkout_tokens_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges_patient"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_guest_checkout_tokens_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "pill_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_guest_checkout_tokens_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pill_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_guest_checkout_tokens_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_guest_checkout_tokens_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      pill_leads: {
        Row: {
          checkout_started_at: string | null
          converted_at: string | null
          created_at: string
          email: string
          id: string
          meta: NonNullable<Json>
          name: string
          phone: string
          product_slug: string
          source: string
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          checkout_started_at?: string | null
          converted_at?: string | null
          created_at?: string
          email: string
          id?: string
          meta?: NonNullable<Json>
          name: string
          phone: string
          product_slug?: string
          source?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          checkout_started_at?: string | null
          converted_at?: string | null
          created_at?: string
          email?: string
          id?: string
          meta?: NonNullable<Json>
          name?: string
          phone?: string
          product_slug?: string
          source?: string
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      pill_legal_documents: {
        Row: {
          body_md: string
          created_at: string
          created_by: string | null
          id: string
          is_current: boolean
          published_at: string | null
          slug: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          body_md: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_current?: boolean
          published_at?: string | null
          slug: string
          title: string
          updated_at?: string
          version: number
        }
        Update: {
          body_md?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_current?: boolean
          published_at?: string | null
          slug?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      pill_notification_log: {
        Row: {
          channel: string
          created_at: string
          error_message: string | null
          id: string
          meta: NonNullable<Json>
          order_id: string | null
          patient_id: string | null
          provider_id: string | null
          recipient: string
          status: string
          template: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          error_message?: string | null
          id?: string
          meta?: NonNullable<Json>
          order_id?: string | null
          patient_id?: string | null
          provider_id?: string | null
          recipient: string
          status?: string
          template: string
          user_id?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          error_message?: string | null
          id?: string
          meta?: NonNullable<Json>
          order_id?: string | null
          patient_id?: string | null
          provider_id?: string | null
          recipient?: string
          status?: string
          template?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pill_notification_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pill_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_notification_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_notification_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      pill_orders: {
        Row: {
          asaas_payment_id: string | null
          charge_id: string | null
          created_at: string
          id: string
          lead_id: string | null
          meta: NonNullable<Json>
          patient_id: string
          payment_status: Database["public"]["Enums"]["payment_status"]
          product_id: string
          updated_at: string
          wiapy_payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_payment_id?: string | null
          charge_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          meta?: NonNullable<Json>
          patient_id: string
          payment_status?: Database["public"]["Enums"]["payment_status"]
          product_id: string
          updated_at?: string
          wiapy_payment_id?: string | null
        }
        Update: {
          asaas_payment_id?: string | null
          charge_id?: string | null
          created_at?: string
          id?: string
          lead_id?: string | null
          meta?: NonNullable<Json>
          patient_id?: string
          payment_status?: Database["public"]["Enums"]["payment_status"]
          product_id?: string
          updated_at?: string
          wiapy_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pill_orders_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_orders_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges_patient"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_orders_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "pill_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_orders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_orders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "pill_products"
            referencedColumns: ["id"]
          },
        ]
      }
      pill_products: {
        Row: {
          created_at: string
          currency: string
          description: string | null
          id: string
          is_active: boolean
          metadata: NonNullable<Json>
          plan_id: string
          price_cents: number
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          metadata?: NonNullable<Json>
          plan_id: string
          price_cents: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          metadata?: NonNullable<Json>
          plan_id?: string
          price_cents?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pill_products_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      pill_term_acceptances: {
        Row: {
          accepted_at: string
          display_name: string | null
          document_id: string
          document_version: number
          email: string | null
          id: string
          ip: unknown
          patient_id: string | null
          source: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          display_name?: string | null
          document_id: string
          document_version: number
          email?: string | null
          id?: string
          ip?: unknown
          patient_id?: string | null
          source?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          display_name?: string | null
          document_id?: string
          document_version?: number
          email?: string | null
          id?: string
          ip?: unknown
          patient_id?: string | null
          source?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pill_term_acceptances_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "pill_legal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_term_acceptances_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pill_term_acceptances_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_operational_settings: {
        Row: {
          cancellation_min_hours_notice: number
          cancellation_partial_percent: number
          id: string
          late_reschedule_partial_percent: number
          late_reschedule_requires_certificate: boolean
          reschedule_max_days_ahead: number
          reschedule_requires_same_pp_for_patient: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_min_hours_notice?: number
          cancellation_partial_percent?: number
          id?: string
          late_reschedule_partial_percent?: number
          late_reschedule_requires_certificate?: boolean
          reschedule_max_days_ahead?: number
          reschedule_requires_same_pp_for_patient?: boolean
          updated_at?: string
        }
        Update: {
          cancellation_min_hours_notice?: number
          cancellation_partial_percent?: number
          id?: string
          late_reschedule_partial_percent?: number
          late_reschedule_requires_certificate?: boolean
          reschedule_max_days_ahead?: number
          reschedule_requires_same_pp_for_patient?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          assessment_fee_cents: number
          assessment_pp_share_cents: number
          early_cycle_discount_pct: number
          id: string
          late_fine_pct: number
          late_interest_pct_month: number
          max_weekly_sessions_pp: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_fee_cents?: number
          assessment_pp_share_cents?: number
          early_cycle_discount_pct?: number
          id?: string
          late_fine_pct?: number
          late_interest_pct_month?: number
          max_weekly_sessions_pp?: number
          updated_at?: string
        }
        Update: {
          assessment_fee_cents?: number
          assessment_pp_share_cents?: number
          early_cycle_discount_pct?: number
          id?: string
          late_fine_pct?: number
          late_interest_pct_month?: number
          max_weekly_sessions_pp?: number
          updated_at?: string
        }
        Relationships: []
      }
      pp_academy_exemptions: {
        Row: {
          created_at: string
          expires_at: string | null
          gate_target: Database["public"]["Enums"]["academy_gate_target"] | null
          granted_by: string | null
          id: string
          professional_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          gate_target?:
            | Database["public"]["Enums"]["academy_gate_target"]
            | null
          granted_by?: string | null
          id?: string
          professional_id: string
          reason: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          gate_target?:
            | Database["public"]["Enums"]["academy_gate_target"]
            | null
          granted_by?: string | null
          id?: string
          professional_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "pp_academy_exemptions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_academy_exemptions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_academy_exemptions_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_academy_exemptions_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      pp_patente_tiers: {
        Row: {
          base_pp_percent: number
          label: string
          patente: Database["public"]["Enums"]["pp_patente"]
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          base_pp_percent: number
          label: string
          patente: Database["public"]["Enums"]["pp_patente"]
          sort_order: number
        }
        Update: {
          base_pp_percent?: number
          label?: string
          patente?: Database["public"]["Enums"]["pp_patente"]
          sort_order?: number
        }
        Relationships: []
      }
      pp_points_ledger: {
        Row: {
          balance_after: number
          balance_kind: string
          created_at: string
          id: string
          notes: string | null
          points_delta: number
          professional_id: string
          reference_id: string | null
          reference_type: string | null
          rule_code: string
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          balance_kind?: string
          created_at?: string
          id?: string
          notes?: string | null
          points_delta: number
          professional_id: string
          reference_id?: string | null
          reference_type?: string | null
          rule_code: string
        }
        Update: {
          balance_after?: number
          balance_kind?: string
          created_at?: string
          id?: string
          notes?: string | null
          points_delta?: number
          professional_id?: string
          reference_id?: string | null
          reference_type?: string | null
          rule_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "pp_points_ledger_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_points_ledger_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_points_ledger_rule_code_fkey"
            columns: ["rule_code"]
            isOneToOne: false
            referencedRelation: "pp_points_rules"
            referencedColumns: ["rule_code"]
          },
        ]
      }
      pp_points_rules: {
        Row: {
          id: string
          is_active: boolean
          label: string
          max_applications: number | null
          only_patente: Database["public"]["Enums"]["pp_patente"] | null
          points_delta: number
          rule_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          label: string
          max_applications?: number | null
          only_patente?: Database["public"]["Enums"]["pp_patente"] | null
          points_delta: number
          rule_code: string
          updated_at?: string
        }
        Update: {
          id?: string
          is_active?: boolean
          label?: string
          max_applications?: number | null
          only_patente?: Database["public"]["Enums"]["pp_patente"] | null
          points_delta?: number
          rule_code?: string
          updated_at?: string
        }
        Relationships: []
      }
      pp_points_settings: {
        Row: {
          bronze_months: number
          bronze_threshold: number
          id: string
          nps_0_2: number
          nps_3_4: number
          nps_5_6: number
          nps_7_8: number
          nps_9_10: number
          ouro_months: number
          ouro_threshold: number
          prata_months: number
          prata_threshold: number
          show_next_tier_hint: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          bronze_months?: number
          bronze_threshold?: number
          id?: string
          nps_0_2?: number
          nps_3_4?: number
          nps_5_6?: number
          nps_7_8?: number
          nps_9_10?: number
          ouro_months?: number
          ouro_threshold?: number
          prata_months?: number
          prata_threshold?: number
          show_next_tier_hint?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bronze_months?: number
          bronze_threshold?: number
          id?: string
          nps_0_2?: number
          nps_3_4?: number
          nps_5_6?: number
          nps_7_8?: number
          nps_9_10?: number
          ouro_months?: number
          ouro_threshold?: number
          prata_months?: number
          prata_threshold?: number
          show_next_tier_hint?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pp_points_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_points_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pp_referrals: {
        Row: {
          created_at: string
          id: string
          points_awarded_at: string | null
          referral_code: string
          referred_professional_id: string | null
          referrer_professional_id: string
          status: Database["public"]["Enums"]["pp_referral_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          points_awarded_at?: string | null
          referral_code: string
          referred_professional_id?: string | null
          referrer_professional_id: string
          status?: Database["public"]["Enums"]["pp_referral_status"]
        }
        Update: {
          created_at?: string
          id?: string
          points_awarded_at?: string | null
          referral_code?: string
          referred_professional_id?: string | null
          referrer_professional_id?: string
          status?: Database["public"]["Enums"]["pp_referral_status"]
        }
        Relationships: [
          {
            foreignKeyName: "pp_referrals_referred_professional_id_fkey"
            columns: ["referred_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_referrals_referred_professional_id_fkey"
            columns: ["referred_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_referrals_referrer_professional_id_fkey"
            columns: ["referrer_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pp_referrals_referrer_professional_id_fkey"
            columns: ["referrer_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_matrix_entries: {
        Row: {
          created_at: string
          id: string
          patient_level: Database["public"]["Enums"]["patient_level"]
          region_id: string
          session_price_cents: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          patient_level: Database["public"]["Enums"]["patient_level"]
          region_id: string
          session_price_cents: number
          version_id: string
        }
        Update: {
          created_at?: string
          id?: string
          patient_level?: Database["public"]["Enums"]["patient_level"]
          region_id?: string
          session_price_cents?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_matrix_entries_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_matrix_entries_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "pricing_matrix_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_matrix_versions: {
        Row: {
          created_at: string
          effective_from: string
          id: string
          is_active: boolean
          notes: string | null
          version_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_from?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          version_code: string
        }
        Update: {
          created_at?: string
          effective_from?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          version_code?: string
        }
        Relationships: []
      }
      professional_bank_accounts: {
        Row: {
          account_number: string | null
          account_type: string | null
          agency: string | null
          bank_code: string | null
          bank_name: string | null
          created_at: string
          holder_document: string | null
          holder_name: string | null
          id: string
          pix_key: string | null
          professional_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          account_type?: string | null
          agency?: string | null
          bank_code?: string | null
          bank_name?: string | null
          created_at?: string
          holder_document?: string | null
          holder_name?: string | null
          id?: string
          pix_key?: string | null
          professional_id: string
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          account_type?: string | null
          agency?: string | null
          bank_code?: string | null
          bank_name?: string | null
          created_at?: string
          holder_document?: string | null
          holder_name?: string | null
          id?: string
          pix_key?: string | null
          professional_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_bank_accounts_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: true
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_bank_accounts_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: true
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_business_cards: {
        Row: {
          created_at: string
          id: string
          photo_source_url: string | null
          photo_storage_path: string | null
          professional_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          photo_source_url?: string | null
          photo_storage_path?: string | null
          professional_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          photo_source_url?: string | null
          photo_storage_path?: string | null
          professional_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_business_cards_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: true
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_business_cards_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: true
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_councils: {
        Row: {
          council_type: Database["public"]["Enums"]["council_type"]
          created_at: string
          id: string
          professional_id: string
          registration_number: string
        }
        ComputedFields: never
        Insert: {
          council_type: Database["public"]["Enums"]["council_type"]
          created_at?: string
          id?: string
          professional_id: string
          registration_number: string
        }
        Update: {
          council_type?: Database["public"]["Enums"]["council_type"]
          created_at?: string
          id?: string
          professional_id?: string
          registration_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_councils_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_councils_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_documents: {
        Row: {
          document_type: Database["public"]["Enums"]["professional_document_type"]
          file_name: string | null
          id: string
          professional_id: string
          source_url: string | null
          storage_path: string | null
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          document_type: Database["public"]["Enums"]["professional_document_type"]
          file_name?: string | null
          id?: string
          professional_id: string
          source_url?: string | null
          storage_path?: string | null
          uploaded_at?: string
        }
        Update: {
          document_type?: Database["public"]["Enums"]["professional_document_type"]
          file_name?: string | null
          id?: string
          professional_id?: string
          source_url?: string | null
          storage_path?: string | null
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_documents_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_documents_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_invoices: {
        Row: {
          cycle_id: string
          file_name: string | null
          id: string
          professional_id: string
          storage_path: string
          transfer_id: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          cycle_id: string
          file_name?: string | null
          id?: string
          professional_id: string
          storage_path: string
          transfer_id: string
          uploaded_at?: string
        }
        Update: {
          cycle_id?: string
          file_name?: string | null
          id?: string
          professional_id?: string
          storage_path?: string
          transfer_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_invoices_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_invoices_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_invoices_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_invoices_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_invoices_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: true
            referencedRelation: "transfers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_invoices_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: true
            referencedRelation: "transfers_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_weekly_hours: {
        Row: {
          created_at: string
          id: string
          professional_id: string
          total_hours: number
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          professional_id: string
          total_hours?: number
          updated_at?: string
          week_start: string
        }
        Update: {
          created_at?: string
          id?: string
          professional_id?: string
          total_hours?: number
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_weekly_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professional_weekly_hours_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      professionals: {
        Row: {
          address: string | null
          asaas_wallet_id: string | null
          birth_date: string | null
          cardiorrespiratory_experience_description: string | null
          cardiorrespiratory_habilitation_status: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
          cardiorrespiratory_request_basis:
            | Database["public"]["Enums"]["cardiorrespiratory_request_basis"]
            | null
          cpf_cnpj: string | null
          created_at: string
          credentialing_status: Database["public"]["Enums"]["credentialing_status"]
          email: string
          flag_assinado: boolean
          flag_encaminhado: boolean
          full_name: string
          id: string
          imported_active_exception: boolean
          is_active: boolean
          last_lat: number | null
          last_lng: number | null
          location_updated_at: string | null
          patente: Database["public"]["Enums"]["pp_patente"]
          patente_earned_at: string | null
          patient_preferences: Database["public"]["Enums"]["pp_technical_category"][]
          person_type: Database["public"]["Enums"]["person_type"]
          phone: string | null
          points_grandfathered: boolean
          points_permanent: number
          points_total: number
          points_variable: number
          pp_class: Database["public"]["Enums"]["pp_class"]
          profession: Database["public"]["Enums"]["profession_type"]
          referral_code: string | null
          referral_count_pre_bronze: number
          referral_source: string | null
          specialty: string | null
          technical_categories: Database["public"]["Enums"]["pp_technical_category"][]
          updated_at: string
          user_id: string | null
          weekly_hour_limit: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          asaas_wallet_id?: string | null
          birth_date?: string | null
          cardiorrespiratory_experience_description?: string | null
          cardiorrespiratory_habilitation_status?: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
          cardiorrespiratory_request_basis?:
            | Database["public"]["Enums"]["cardiorrespiratory_request_basis"]
            | null
          cpf_cnpj?: string | null
          created_at?: string
          credentialing_status?: Database["public"]["Enums"]["credentialing_status"]
          email: string
          flag_assinado?: boolean
          flag_encaminhado?: boolean
          full_name: string
          id?: string
          imported_active_exception?: boolean
          is_active?: boolean
          last_lat?: number | null
          last_lng?: number | null
          location_updated_at?: string | null
          patente?: Database["public"]["Enums"]["pp_patente"]
          patente_earned_at?: string | null
          patient_preferences?: Database["public"]["Enums"]["pp_technical_category"][]
          person_type?: Database["public"]["Enums"]["person_type"]
          phone?: string | null
          points_grandfathered?: boolean
          points_permanent?: number
          points_total?: number
          points_variable?: number
          pp_class?: Database["public"]["Enums"]["pp_class"]
          profession?: Database["public"]["Enums"]["profession_type"]
          referral_code?: string | null
          referral_count_pre_bronze?: number
          referral_source?: string | null
          specialty?: string | null
          technical_categories?: Database["public"]["Enums"]["pp_technical_category"][]
          updated_at?: string
          user_id?: string | null
          weekly_hour_limit?: number
        }
        Update: {
          address?: string | null
          asaas_wallet_id?: string | null
          birth_date?: string | null
          cardiorrespiratory_experience_description?: string | null
          cardiorrespiratory_habilitation_status?: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
          cardiorrespiratory_request_basis?:
            | Database["public"]["Enums"]["cardiorrespiratory_request_basis"]
            | null
          cpf_cnpj?: string | null
          created_at?: string
          credentialing_status?: Database["public"]["Enums"]["credentialing_status"]
          email?: string
          flag_assinado?: boolean
          flag_encaminhado?: boolean
          full_name?: string
          id?: string
          imported_active_exception?: boolean
          is_active?: boolean
          last_lat?: number | null
          last_lng?: number | null
          location_updated_at?: string | null
          patente?: Database["public"]["Enums"]["pp_patente"]
          patente_earned_at?: string | null
          patient_preferences?: Database["public"]["Enums"]["pp_technical_category"][]
          person_type?: Database["public"]["Enums"]["person_type"]
          phone?: string | null
          points_grandfathered?: boolean
          points_permanent?: number
          points_total?: number
          points_variable?: number
          pp_class?: Database["public"]["Enums"]["pp_class"]
          profession?: Database["public"]["Enums"]["profession_type"]
          referral_code?: string | null
          referral_count_pre_bronze?: number
          referral_source?: string | null
          specialty?: string | null
          technical_categories?: Database["public"]["Enums"]["pp_technical_category"][]
          updated_at?: string
          user_id?: string | null
          weekly_hour_limit?: number
        }
        Relationships: [
          {
            foreignKeyName: "professionals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professionals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_active: boolean
          must_reaccept_terms: boolean
          primary_role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          is_active?: boolean
          must_reaccept_terms?: boolean
          primary_role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          must_reaccept_terms?: boolean
          primary_role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      receipt_templates: {
        Row: {
          content_template: string
          created_at: string
          id: string
          is_default: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          content_template: string
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
        }
        Update: {
          content_template?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Relationships: []
      }
      refunds: {
        Row: {
          amount_cents: number
          closure_id: string
          created_at: string
          cycle_id: string
          executed_at: string | null
          gateway_ref: string | null
          id: string
          status: Database["public"]["Enums"]["refund_status"]
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          closure_id: string
          created_at?: string
          cycle_id: string
          executed_at?: string | null
          gateway_ref?: string | null
          id?: string
          status?: Database["public"]["Enums"]["refund_status"]
        }
        Update: {
          amount_cents?: number
          closure_id?: string
          created_at?: string
          cycle_id?: string
          executed_at?: string | null
          gateway_ref?: string | null
          id?: string
          status?: Database["public"]["Enums"]["refund_status"]
        }
        Relationships: [
          {
            foreignKeyName: "refunds_closure_id_fkey"
            columns: ["closure_id"]
            isOneToOne: false
            referencedRelation: "financial_closures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          cities_description: string | null
          code: Database["public"]["Enums"]["region_code"]
          created_at: string
          id: string
          name: string
          patient_service_available: boolean
        }
        ComputedFields: never
        Insert: {
          cities_description?: string | null
          code: Database["public"]["Enums"]["region_code"]
          created_at?: string
          id?: string
          name: string
          patient_service_available?: boolean
        }
        Update: {
          cities_description?: string | null
          code?: Database["public"]["Enums"]["region_code"]
          created_at?: string
          id?: string
          name?: string
          patient_service_available?: boolean
        }
        Relationships: []
      }
      reschedule_events: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          created_at: string
          cycle_id: string
          id: string
          is_valid_justification: boolean | null
          reason_category:
            | Database["public"]["Enums"]["reschedule_reason_category"]
            | null
          reason_text: string | null
          requested_by: string | null
          sequence_number: number
          session_id: string
          warning_acknowledged: boolean
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
          cycle_id: string
          id?: string
          is_valid_justification?: boolean | null
          reason_category?:
            | Database["public"]["Enums"]["reschedule_reason_category"]
            | null
          reason_text?: string | null
          requested_by?: string | null
          sequence_number: number
          session_id: string
          warning_acknowledged?: boolean
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
          cycle_id?: string
          id?: string
          is_valid_justification?: boolean | null
          reason_category?:
            | Database["public"]["Enums"]["reschedule_reason_category"]
            | null
          reason_text?: string | null
          requested_by?: string | null
          sequence_number?: number
          session_id?: string
          warning_acknowledged?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "reschedule_events_acknowledged_by_fkey"
            columns: ["acknowledged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_events_acknowledged_by_fkey"
            columns: ["acknowledged_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_events_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_events_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_events_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_events_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduling_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          proposal_id: string
          sender_role: string
          template_code: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          proposal_id: string
          sender_role: string
          template_code: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          proposal_id?: string
          sender_role?: string
          template_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduling_messages_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "scheduling_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduling_proposal_slots: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          proposal_id: string
          sort_order: number
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          proposal_id: string
          sort_order?: number
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          proposal_id?: string
          sort_order?: number
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduling_proposal_slots_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "scheduling_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduling_proposals: {
        Row: {
          confirmed_slot_id: string | null
          created_at: string
          cycle_id: string | null
          demand_id: string | null
          expires_at: string | null
          id: string
          patient_id: string
          professional_id: string
          proposal_type: Database["public"]["Enums"]["scheduling_proposal_type"]
          rejection_reason: string | null
          session_id: string | null
          status: Database["public"]["Enums"]["scheduling_proposal_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed_slot_id?: string | null
          created_at?: string
          cycle_id?: string | null
          demand_id?: string | null
          expires_at?: string | null
          id?: string
          patient_id: string
          professional_id: string
          proposal_type: Database["public"]["Enums"]["scheduling_proposal_type"]
          rejection_reason?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["scheduling_proposal_status"]
          updated_at?: string
        }
        Update: {
          confirmed_slot_id?: string | null
          created_at?: string
          cycle_id?: string | null
          demand_id?: string | null
          expires_at?: string | null
          id?: string
          patient_id?: string
          professional_id?: string
          proposal_type?: Database["public"]["Enums"]["scheduling_proposal_type"]
          rejection_reason?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["scheduling_proposal_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduling_proposals_confirmed_slot_fkey"
            columns: ["confirmed_slot_id"]
            isOneToOne: false
            referencedRelation: "scheduling_proposal_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduling_proposals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_adjustments: {
        Row: {
          cancelled_at: string
          created_at: string
          created_by: string | null
          cycle_id: string
          family_charge_cents: number
          id: string
          larsana_cents: number
          partial_percent: number
          pp_transfer_cents: number
          reason: string
          refund_family_cents: number
          session_id: string
          session_value_cents: number
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string
          created_at?: string
          created_by?: string | null
          cycle_id: string
          family_charge_cents?: number
          id?: string
          larsana_cents: number
          partial_percent?: number
          pp_transfer_cents: number
          reason?: string
          refund_family_cents: number
          session_id: string
          session_value_cents: number
        }
        Update: {
          cancelled_at?: string
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          family_charge_cents?: number
          id?: string
          larsana_cents?: number
          partial_percent?: number
          pp_transfer_cents?: number
          reason?: string
          refund_family_cents?: number
          session_id?: string
          session_value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "session_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_adjustments_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_adjustments_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_adjustments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_reschedule_requests: {
        Row: {
          certificate_storage_path: string | null
          created_at: string
          created_by: string | null
          cycle_id: string
          id: string
          initiated_by: Database["public"]["Enums"]["reschedule_initiated_by"]
          original_professional_id: string | null
          original_scheduled_at: string
          patient_id: string
          patient_reason: string | null
          proposed_scheduled_at: string | null
          reschedule_deadline: string
          responsible_professional_id: string
          scheduling_proposal_id: string | null
          session_adjustment_id: string | null
          session_id: string
          status: Database["public"]["Enums"]["reschedule_request_status"]
          substitute_professional_id: string | null
          updated_at: string
          window_type: Database["public"]["Enums"]["reschedule_window_type"]
        }
        ComputedFields: never
        Insert: {
          certificate_storage_path?: string | null
          created_at?: string
          created_by?: string | null
          cycle_id: string
          id?: string
          initiated_by: Database["public"]["Enums"]["reschedule_initiated_by"]
          original_professional_id?: string | null
          original_scheduled_at: string
          patient_id: string
          patient_reason?: string | null
          proposed_scheduled_at?: string | null
          reschedule_deadline: string
          responsible_professional_id: string
          scheduling_proposal_id?: string | null
          session_adjustment_id?: string | null
          session_id: string
          status?: Database["public"]["Enums"]["reschedule_request_status"]
          substitute_professional_id?: string | null
          updated_at?: string
          window_type: Database["public"]["Enums"]["reschedule_window_type"]
        }
        Update: {
          certificate_storage_path?: string | null
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          id?: string
          initiated_by?: Database["public"]["Enums"]["reschedule_initiated_by"]
          original_professional_id?: string | null
          original_scheduled_at?: string
          patient_id?: string
          patient_reason?: string | null
          proposed_scheduled_at?: string | null
          reschedule_deadline?: string
          responsible_professional_id?: string
          scheduling_proposal_id?: string | null
          session_adjustment_id?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["reschedule_request_status"]
          substitute_professional_id?: string | null
          updated_at?: string
          window_type?: Database["public"]["Enums"]["reschedule_window_type"]
        }
        Relationships: [
          {
            foreignKeyName: "session_reschedule_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_original_professional_id_fkey"
            columns: ["original_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_original_professional_id_fkey"
            columns: ["original_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_responsible_professional_id_fkey"
            columns: ["responsible_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_responsible_professional_id_fkey"
            columns: ["responsible_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_scheduling_proposal_id_fkey"
            columns: ["scheduling_proposal_id"]
            isOneToOne: false
            referencedRelation: "scheduling_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_session_adjustment_id_fkey"
            columns: ["session_adjustment_id"]
            isOneToOne: false
            referencedRelation: "session_adjustments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_substitute_professional_id_fkey"
            columns: ["substitute_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_reschedule_requests_substitute_professional_id_fkey"
            columns: ["substitute_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      social_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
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
            foreignKeyName: "social_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_student_feed"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          author_id: string
          bunny_path: string | null
          bunny_video_id: string | null
          caption: string | null
          content_id: string | null
          cover_color: string | null
          created_at: string
          day_index: number | null
          expires_at: string | null
          id: string
          kind: string
          like_count: number
          media_type: string
          plan_id: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          bunny_path?: string | null
          bunny_video_id?: string | null
          caption?: string | null
          content_id?: string | null
          cover_color?: string | null
          created_at?: string
          day_index?: number | null
          expires_at?: string | null
          id?: string
          kind: string
          like_count?: number
          media_type: string
          plan_id?: string | null
          title?: string | null
        }
        Update: {
          author_id?: string
          bunny_path?: string | null
          bunny_video_id?: string | null
          caption?: string | null
          content_id?: string | null
          cover_color?: string | null
          created_at?: string
          day_index?: number | null
          expires_at?: string | null
          id?: string
          kind?: string
          like_count?: number
          media_type?: string
          plan_id?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      sp_municipalities: {
        Row: {
          created_at: string
          ibge_code: number
          id: string
          name: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ibge_code: number
          id?: string
          name: string
          state?: string
        }
        Update: {
          created_at?: string
          ibge_code?: number
          id?: string
          name?: string
          state?: string
        }
        Relationships: []
      }
      sp_neighborhoods: {
        Row: {
          created_at: string
          id: string
          municipality_id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          municipality_id: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          municipality_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sp_neighborhoods_municipality_id_fkey"
            columns: ["municipality_id"]
            isOneToOne: false
            referencedRelation: "sp_municipalities"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_profiles: {
        Row: {
          can_approve_credenciamento: boolean
          can_manage_academy: boolean
          can_manage_pricing: boolean
          can_manage_users: boolean
          can_release_transfer: boolean
          created_at: string
          id: string
          staff_role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_approve_credenciamento?: boolean
          can_manage_academy?: boolean
          can_manage_pricing?: boolean
          can_manage_users?: boolean
          can_release_transfer?: boolean
          created_at?: string
          id?: string
          staff_role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          can_approve_credenciamento?: boolean
          can_manage_academy?: boolean
          can_manage_pricing?: boolean
          can_manage_users?: boolean
          can_release_transfer?: boolean
          created_at?: string
          id?: string
          staff_role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sub_pp_repasses: {
        Row: {
          amount_cents: number
          asaas_transfer_id: string | null
          assigned_professional_id: string
          created_at: string
          cycle_id: string
          id: string
          patient_id: string
          pp_percentage: number
          reschedule_request_id: string | null
          session_id: string
          session_number: number
          session_unit_price_cents: number
          status: Database["public"]["Enums"]["transfer_status"]
          substitute_professional_id: string
          transferred_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          asaas_transfer_id?: string | null
          assigned_professional_id: string
          created_at?: string
          cycle_id: string
          id?: string
          patient_id: string
          pp_percentage: number
          reschedule_request_id?: string | null
          session_id: string
          session_number: number
          session_unit_price_cents: number
          status?: Database["public"]["Enums"]["transfer_status"]
          substitute_professional_id: string
          transferred_at?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          asaas_transfer_id?: string | null
          assigned_professional_id?: string
          created_at?: string
          cycle_id?: string
          id?: string
          patient_id?: string
          pp_percentage?: number
          reschedule_request_id?: string | null
          session_id?: string
          session_number?: number
          session_unit_price_cents?: number
          status?: Database["public"]["Enums"]["transfer_status"]
          substitute_professional_id?: string
          transferred_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_pp_repasses_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_reschedule_request_id_fkey"
            columns: ["reschedule_request_id"]
            isOneToOne: false
            referencedRelation: "session_reschedule_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "care_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_substitute_professional_id_fkey"
            columns: ["substitute_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sub_pp_repasses_substitute_professional_id_fkey"
            columns: ["substitute_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          created_at: string
          description: string | null
          id: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_queue: {
        Row: {
          cycle_id: string
          id: string
          professional_id: string
          queued_at: string
          released_at: string | null
          status: Database["public"]["Enums"]["transfer_status"]
        }
        ComputedFields: never
        Insert: {
          cycle_id: string
          id?: string
          professional_id: string
          queued_at?: string
          released_at?: string | null
          status?: Database["public"]["Enums"]["transfer_status"]
        }
        Update: {
          cycle_id?: string
          id?: string
          professional_id?: string
          queued_at?: string
          released_at?: string | null
          status?: Database["public"]["Enums"]["transfer_status"]
        }
        Relationships: [
          {
            foreignKeyName: "transfer_queue_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_queue_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_queue_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_queue_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
      transfers: {
        Row: {
          asaas_transfer_id: string | null
          commission_percent: number
          created_at: string
          cycle_id: string
          first_month_retention_applied: boolean
          id: string
          larsana_margin_cents: number
          patient_charged_amount_cents: number
          pp_class: Database["public"]["Enums"]["pp_class"]
          pp_transfer_amount_cents: number
          professional_id: string
          status: Database["public"]["Enums"]["transfer_status"]
          transferred_at: string | null
          updated_at: string
          validated_at: string | null
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_transfer_id?: string | null
          commission_percent: number
          created_at?: string
          cycle_id: string
          first_month_retention_applied?: boolean
          id?: string
          larsana_margin_cents: number
          patient_charged_amount_cents: number
          pp_class: Database["public"]["Enums"]["pp_class"]
          pp_transfer_amount_cents: number
          professional_id: string
          status?: Database["public"]["Enums"]["transfer_status"]
          transferred_at?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          asaas_transfer_id?: string | null
          commission_percent?: number
          created_at?: string
          cycle_id?: string
          first_month_retention_applied?: boolean
          id?: string
          larsana_margin_cents?: number
          patient_charged_amount_cents?: number
          pp_class?: Database["public"]["Enums"]["pp_class"]
          pp_transfer_amount_cents?: number
          professional_id?: string
          status?: Database["public"]["Enums"]["transfer_status"]
          transferred_at?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transfers_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_pauses: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          patient_id: string
          paused_at: string
          reason: string | null
          resumed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id: string
          paused_at?: string
          reason?: string | null
          resumed_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id?: string
          paused_at?: string
          reason?: string | null
          resumed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "treatment_pauses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_pauses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_pauses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_pauses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_webhook_events: {
        Row: {
          created_at: string
          error_code: string | null
          error_title: string | null
          id: string
          payload: NonNullable<Json>
          status: string | null
          wa_id: string | null
          wamid: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_code?: string | null
          error_title?: string | null
          id?: string
          payload?: NonNullable<Json>
          status?: string | null
          wa_id?: string | null
          wamid?: string | null
        }
        Update: {
          created_at?: string
          error_code?: string | null
          error_title?: string | null
          id?: string
          payload?: NonNullable<Json>
          status?: string | null
          wa_id?: string | null
          wamid?: string | null
        }
        Relationships: []
      }
      wallet_protection_incidents: {
        Row: {
          description: string | null
          id: string
          incident_type: string
          patient_id: string | null
          professional_id: string | null
          reported_at: string
          reported_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          incident_type: string
          patient_id?: string | null
          professional_id?: string | null
          reported_at?: string
          reported_by?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          incident_type?: string
          patient_id?: string | null
          professional_id?: string | null
          reported_at?: string
          reported_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_protection_incidents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_protection_incidents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_protection_incidents_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_protection_incidents_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_protection_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_protection_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wiapy_webhook_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_kind: string
          id: string
          payload: NonNullable<Json>
          payment_status: string | null
          processed_at: string | null
          wiapy_payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          event_kind?: string
          id?: string
          payload: NonNullable<Json>
          payment_status?: string | null
          processed_at?: string | null
          wiapy_payment_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_kind?: string
          id?: string
          payload?: NonNullable<Json>
          payment_status?: string | null
          processed_at?: string | null
          wiapy_payment_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      care_cycles_pp: {
        Row: {
          assigned_professional_id: string | null
          closed_at: string | null
          created_at: string | null
          cycle_number: number | null
          id: string | null
          is_first_month_capture: boolean | null
          patient_id: string | null
          patient_level: Database["public"]["Enums"]["patient_level"] | null
          payment_status: Database["public"]["Enums"]["payment_status"] | null
          region_id: string | null
          session_count: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["cycle_status"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_professional_id?: string | null
          closed_at?: string | null
          created_at?: string | null
          cycle_number?: number | null
          id?: string | null
          is_first_month_capture?: boolean | null
          patient_id?: string | null
          patient_level?: Database["public"]["Enums"]["patient_level"] | null
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          region_id?: string | null
          session_count?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["cycle_status"] | null
          updated_at?: string | null
        }
        Update: {
          assigned_professional_id?: string | null
          closed_at?: string | null
          created_at?: string | null
          cycle_number?: number | null
          id?: string | null
          is_first_month_capture?: boolean | null
          patient_id?: string | null
          patient_level?: Database["public"]["Enums"]["patient_level"] | null
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          region_id?: string | null
          session_count?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["cycle_status"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "care_cycles_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_assigned_professional_id_fkey"
            columns: ["assigned_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_cycles_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      charges_patient: {
        Row: {
          amount_cents: number | null
          asaas_payment_id: string | null
          assessment_credit_cents: number | null
          assessment_id: string | null
          boleto_url: string | null
          charge_kind: Database["public"]["Enums"]["charge_kind"] | null
          created_at: string | null
          cycle_id: string | null
          description: string | null
          due_date: string | null
          id: string | null
          paid_at: string | null
          patient_id: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          payment_status: Database["public"]["Enums"]["payment_status"] | null
          pix_copy_paste: string | null
          pix_qr_code: string | null
          receipt_storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          asaas_payment_id?: string | null
          assessment_credit_cents?: number | null
          assessment_id?: string | null
          boleto_url?: string | null
          charge_kind?: Database["public"]["Enums"]["charge_kind"] | null
          created_at?: string | null
          cycle_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string | null
          paid_at?: string | null
          patient_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          pix_copy_paste?: string | null
          pix_qr_code?: string | null
          receipt_storage_path?: string | null
        }
        Update: {
          amount_cents?: number | null
          asaas_payment_id?: string | null
          assessment_credit_cents?: number | null
          assessment_id?: string | null
          boleto_url?: string | null
          charge_kind?: Database["public"]["Enums"]["charge_kind"] | null
          created_at?: string | null
          cycle_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string | null
          paid_at?: string | null
          patient_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          pix_copy_paste?: string | null
          pix_qr_code?: string | null
          receipt_storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "charges_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "initial_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients_pp"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_kpis: {
        Row: {
          alertas_abertos: number | null
          avaliacoes_em_analise: number | null
          ciclos_abertos: number | null
          pacientes_ativos: number | null
          pacientes_pausa: number | null
          pagamentos_pendentes: number | null
          pagamentos_vencidos: number | null
          repasses_a_liberar: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      patients_pp: {
        Row: {
          allocated_professional_id: string | null
          attendance_period:
            | Database["public"]["Enums"]["patient_attendance_period"]
            | null
          birth_date: string | null
          care_status: Database["public"]["Enums"]["patient_care_status"] | null
          city_id: string | null
          clinical_summary: string | null
          created_at: string | null
          diagnostic_hypothesis: string | null
          full_name: string | null
          id: string | null
          last_session_at: string | null
          patient_level: Database["public"]["Enums"]["patient_level"] | null
          region_id: string | null
          sex: Database["public"]["Enums"]["patient_sex"] | null
          suggested_weekly_frequency: number | null
        }
        ComputedFields: never
        Insert: {
          allocated_professional_id?: string | null
          attendance_period?:
            | Database["public"]["Enums"]["patient_attendance_period"]
            | null
          birth_date?: string | null
          care_status?:
            | Database["public"]["Enums"]["patient_care_status"]
            | null
          city_id?: string | null
          clinical_summary?: string | null
          created_at?: string | null
          diagnostic_hypothesis?: string | null
          full_name?: string | null
          id?: string | null
          last_session_at?: string | null
          patient_level?: Database["public"]["Enums"]["patient_level"] | null
          region_id?: string | null
          sex?: Database["public"]["Enums"]["patient_sex"] | null
          suggested_weekly_frequency?: number | null
        }
        Update: {
          allocated_professional_id?: string | null
          attendance_period?:
            | Database["public"]["Enums"]["patient_attendance_period"]
            | null
          birth_date?: string | null
          care_status?:
            | Database["public"]["Enums"]["patient_care_status"]
            | null
          city_id?: string | null
          clinical_summary?: string | null
          created_at?: string | null
          diagnostic_hypothesis?: string | null
          full_name?: string | null
          id?: string | null
          last_session_at?: string | null
          patient_level?: Database["public"]["Enums"]["patient_level"] | null
          region_id?: string | null
          sex?: Database["public"]["Enums"]["patient_sex"] | null
          suggested_weekly_frequency?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_allocated_professional_id_fkey"
            columns: ["allocated_professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_allocated_professional_id_fkey"
            columns: ["allocated_professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      social_instructors: {
        Row: {
          avatar_url: string | null
          full_name: string | null
          id: string | null
          is_active: boolean | null
          patente: Database["public"]["Enums"]["pp_patente"] | null
          profession: Database["public"]["Enums"]["profession_type"] | null
          specialty: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "professionals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "professionals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      social_profiles: {
        Row: {
          avatar_url: string | null
          full_name: string | null
          id: string | null
          primary_role: Database["public"]["Enums"]["user_role"] | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string | null
          primary_role?: Database["public"]["Enums"]["user_role"] | null
        }
        Update: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string | null
          primary_role?: Database["public"]["Enums"]["user_role"] | null
        }
        Relationships: []
      }
      social_student_feed: {
        Row: {
          author_id: string | null
          bunny_path: string | null
          bunny_video_id: string | null
          caption: string | null
          content_id: string | null
          cover_color: string | null
          created_at: string | null
          day_index: number | null
          expires_at: string | null
          id: string | null
          kind: string | null
          like_count: number | null
          media_type: string | null
          plan_id: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          bunny_path?: string | null
          bunny_video_id?: string | null
          caption?: string | null
          content_id?: string | null
          cover_color?: string | null
          created_at?: string | null
          day_index?: number | null
          expires_at?: string | null
          id?: string | null
          kind?: string | null
          like_count?: number | null
          media_type?: string | null
          plan_id?: string | null
          title?: string | null
        }
        Update: {
          author_id?: string | null
          bunny_path?: string | null
          bunny_video_id?: string | null
          caption?: string | null
          content_id?: string | null
          cover_color?: string | null
          created_at?: string | null
          day_index?: number | null
          expires_at?: string | null
          id?: string | null
          kind?: string | null
          like_count?: number | null
          media_type?: string | null
          plan_id?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "social_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "larsanapill_weekly_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      transfers_pp: {
        Row: {
          asaas_transfer_id: string | null
          commission_percent: number | null
          created_at: string | null
          cycle_id: string | null
          first_month_retention_applied: boolean | null
          id: string | null
          pp_class: Database["public"]["Enums"]["pp_class"] | null
          pp_transfer_amount_cents: number | null
          professional_id: string | null
          status: Database["public"]["Enums"]["transfer_status"] | null
          transferred_at: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_transfer_id?: string | null
          commission_percent?: number | null
          created_at?: string | null
          cycle_id?: string | null
          first_month_retention_applied?: boolean | null
          id?: string | null
          pp_class?: Database["public"]["Enums"]["pp_class"] | null
          pp_transfer_amount_cents?: number | null
          professional_id?: string | null
          status?: Database["public"]["Enums"]["transfer_status"] | null
          transferred_at?: string | null
          updated_at?: string | null
        }
        Update: {
          asaas_transfer_id?: string | null
          commission_percent?: number | null
          created_at?: string | null
          cycle_id?: string | null
          first_month_retention_applied?: boolean | null
          id?: string | null
          pp_class?: Database["public"]["Enums"]["pp_class"] | null
          pp_transfer_amount_cents?: number | null
          professional_id?: string | null
          status?: Database["public"]["Enums"]["transfer_status"] | null
          transferred_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transfers_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: true
            referencedRelation: "care_cycles_pp"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "social_instructors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _close_cycle_financially_impl: {
        Args: {
          p_admin_decision?: string
          p_created_by?: string
          p_cycle_id: string
          p_pause_type?: Database["public"]["Enums"]["pause_type"]
        }
        Returns: string
      }
      _patient_chat_ensure_thread: {
        Args: { p_patient_id: string; p_user_id: string }
        Returns: string
      }
      accept_assessment_proposal: {
        Args: {
          p_accept_anexo_i?: boolean
          p_accept_anexo_ii?: boolean
          p_assessment_id: string
          p_chosen_weekly_frequency?: number
          p_payment_timing?: Database["public"]["Enums"]["cycle_payment_timing"]
          p_response: Database["public"]["Enums"]["family_response"]
        }
        Returns: Json
      }
      accept_demand: { Args: { p_demand_id: string }; Returns: Json }
      account_has_retained_records: {
        Args: {
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: boolean
      }
      add_business_days_from_date: {
        Args: { p_days: number; p_start: string }
        Returns: string
      }
      admin_close_pp_account: {
        Args: { p_professional_id: string }
        Returns: undefined
      }
      admin_delete_professional: {
        Args: { p_professional_id: string }
        Returns: string
      }
      admin_upload_patient_receipt: {
        Args: {
          p_charge_id: string
          p_receipt_kind?: Database["public"]["Enums"]["patient_receipt_kind"]
          p_storage_path: string
        }
        Returns: string
      }
      apply_absence_half_charge: {
        Args: { p_session_id: string }
        Returns: string
      }
      apply_late_reschedule_fee: {
        Args: { p_reason?: string; p_session_id: string }
        Returns: string
      }
      assert_no_active_reschedule_request: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      assert_pp_can_accept_demand: {
        Args: { p_demand_id: string; p_professional_id?: string }
        Returns: undefined
      }
      assert_pp_can_access_clinical_data: {
        Args: { p_professional_id?: string }
        Returns: undefined
      }
      assert_pp_weekly_session_limit: {
        Args: { p_professional_id: string; p_scheduled_at: string }
        Returns: undefined
      }
      assert_reschedule_date_window: {
        Args: {
          p_max_days: number
          p_new_scheduled_at: string
          p_reference: string
        }
        Returns: undefined
      }
      auth_user_id: { Args: Record<PropertyKey, never>; Returns: string }
      award_pp_points: {
        Args: {
          p_notes?: string
          p_professional_id: string
          p_reference_id?: string
          p_rule_code: string
        }
        Returns: number
      }
      bootstrap_patient_account: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      bulk_import_historical_evolutions: {
        Args: { p_rows: Json }
        Returns: Json
      }
      bulk_import_patient_pp_links: {
        Args: { p_rows: Json; p_skip_duplicates?: boolean }
        Returns: Json
      }
      bulk_import_patients:
        | { Args: { p_rows: Json }; Returns: Json }
        | { Args: { p_rows: Json; p_skip_duplicates?: boolean }; Returns: Json }
      bulk_import_professionals:
        | { Args: { p_rows: Json }; Returns: Json }
        | { Args: { p_rows: Json; p_skip_duplicates?: boolean }; Returns: Json }
      calculate_financial_closure: {
        Args: {
          p_cycle_id: string
          p_pause_type?: Database["public"]["Enums"]["pause_type"]
        }
        Returns: {
          completed_amount_cents: number
          family_refund_amount_cents: number
          gross_cycle_amount_cents: number
          larsana_commission_amount_cents: number
          larsana_percentage: number
          larsana_total_cents: number
          operational_fee_cents: number
          pp_percentage: number
          pp_release_amount_cents: number
          remaining_amount_cents: number
          sessions_completed: number
          sessions_contracted: number
        }[]
      }
      calculate_transfer_amount: {
        Args: { p_cycle_id: string }
        Returns: {
          commission_percent: number
          first_month_retention_applied: boolean
          larsana_margin_cents: number
          pp_transfer_amount_cents: number
        }[]
      }
      can_access_patient: { Args: { p_patient_id: string }; Returns: boolean }
      cancel_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cancel_account_deletion_on_login: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      cancel_session_without_justification: {
        Args: { p_cancelled_at?: string; p_session_id: string }
        Returns: string
      }
      check_auth_email_exists: {
        Args: { p_email: string; p_exclude_user_id?: string }
        Returns: boolean
      }
      check_prontuario_24h: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      classify_reschedule_reason: {
        Args: {
          p_category: Database["public"]["Enums"]["reschedule_reason_category"]
        }
        Returns: Database["public"]["Enums"]["pause_type"]
      }
      close_cycle_financially: {
        Args: {
          p_admin_decision?: string
          p_cycle_id: string
          p_pause_type?: Database["public"]["Enums"]["pause_type"]
        }
        Returns: string
      }
      complete_checked_in_session: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      complete_reschedule_request: {
        Args: {
          p_new_status: Database["public"]["Enums"]["reschedule_request_status"]
          p_proposed_at?: string
          p_request_id: string
        }
        Returns: undefined
      }
      compute_assessment_advance: {
        Args: { p_assessment_id: string; p_outcome: string }
        Returns: {
          amount_cents: number
          applied_percent: number
          base_session_price_cents: number
        }[]
      }
      compute_proposal_total_cents: {
        Args: {
          p_patient_level: Database["public"]["Enums"]["patient_level"]
          p_region_id: string
          p_session_count: number
        }
        Returns: number
      }
      confirm_charge_payment: { Args: { p_charge_id: string }; Returns: Json }
      confirm_pill_order_from_wiapy: {
        Args: {
          p_amount_cents?: number
          p_document?: string
          p_email: string
          p_full_name: string
          p_meta?: Json
          p_payment_method?: string
          p_phone?: string
          p_product_slug?: string
          p_wiapy_payment_id: string
        }
        Returns: Json
      }
      confirm_pill_order_payment: {
        Args: { p_charge_id: string }
        Returns: Json
      }
      confirm_pp_referral_points: {
        Args: { p_referred_professional_id: string }
        Returns: undefined
      }
      count_assigned_pp_completed_sessions: {
        Args: { p_cycle_id: string }
        Returns: number
      }
      credit_lesson_course_points: {
        Args: {
          p_lesson_id: string
          p_professional_id: string
          p_progress_id: string
        }
        Returns: undefined
      }
      current_patient_id_for_user: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_patient_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      current_professional_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      cycle_has_all_sessions_completed: {
        Args: { p_cycle_id: string }
        Returns: boolean
      }
      cycle_has_first_therapy_started: {
        Args: { p_cycle_id: string }
        Returns: boolean
      }
      discontinue_patient_care: {
        Args: {
          p_cycle_id: string
          p_reason_code: string
          p_reason_text?: string
        }
        Returns: Json
      }
      ensure_assessment_agenda_session: {
        Args: {
          p_patient_id: string
          p_professional_id: string
          p_proposal_id?: string
          p_scheduled_at: string
        }
        Returns: string
      }
      ensure_assessment_pp_repasse: {
        Args: { p_demand_id: string; p_professional_id: string }
        Returns: string
      }
      ensure_cycle_start_scheduling_demand: {
        Args: { p_cycle_id: string }
        Returns: string
      }
      ensure_paid_cycle_sessions: {
        Args: { p_cycle_id: string }
        Returns: number
      }
      ensure_professional_referral_code: {
        Args: { p_professional_id: string }
        Returns: string
      }
      ensure_sub_pp_repasse: { Args: { p_session_id: string }; Returns: string }
      estimate_assessment_proposal_total_cents: {
        Args: {
          p_patient_id: string
          p_patient_level: Database["public"]["Enums"]["patient_level"]
          p_session_count: number
        }
        Returns: number
      }
      expire_overdue_assessment_proposals: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finalize_assessment_advance: {
        Args: {
          p_assessment_id: string
          p_cycle_id?: string
          p_outcome: string
        }
        Returns: string
      }
      finalize_session_reschedule: {
        Args: {
          p_keep_professional_id?: string
          p_new_scheduled_at: string
          p_request_id?: string
          p_session_id: string
        }
        Returns: Json
      }
      format_scheduling_slot_label_pt: {
        Args: { p_starts_at: string }
        Returns: string
      }
      freeze_cycle_split_percentages: {
        Args: { p_cycle_id: string }
        Returns: undefined
      }
      generate_contract_number: {
        Args: { p_profession: Database["public"]["Enums"]["profession_type"] }
        Returns: string
      }
      generate_pp_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_account_deletion_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_legal_documents_hub: {
        Args: { p_profile: Database["public"]["Enums"]["legal_term_profile"] }
        Returns: {
          acceptance_mode: Database["public"]["Enums"]["legal_acceptance_mode"]
          accepted_at: string
          accepted_version: string
          profile: Database["public"]["Enums"]["legal_term_profile"]
          requires_reaccept: boolean
          storage_path: string
          term_id: string
          term_type: Database["public"]["Enums"]["legal_term_type"]
          title: string
          version: string
        }[]
      }
      get_medical_record: {
        Args: { p_record_id: string }
        Returns: {
          alert_24h_at: string | null
          alert_24h_triggered: boolean
          content_richtext: string | null
          created_at: string
          crefito_number: string
          cycle_id: string | null
          definitive_deadline_at: string | null
          id: string
          patient_id: string
          professional_id: string
          record_type: Database["public"]["Enums"]["medical_record_type"]
          recorded_at: string
          session_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "medical_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_operational_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          cancellation_min_hours_notice: number
          cancellation_partial_percent: number
          id: string
          late_reschedule_partial_percent: number
          late_reschedule_requires_certificate: boolean
          reschedule_max_days_ahead: number
          reschedule_requires_same_pp_for_patient: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "platform_operational_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_patient_proposal_preview: {
        Args: { p_assessment_id: string }
        Returns: Json
      }
      get_platform_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          assessment_fee_cents: number
          assessment_pp_share_cents: number
          early_cycle_discount_pct: number
          id: string
          late_fine_pct: number
          late_interest_pct_month: number
          max_weekly_sessions_pp: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "platform_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_pp_assessment_repasse_billing: {
        Args: { p_repasse_id: string }
        Returns: Json
      }
      get_pp_transfer_billing: {
        Args: { p_transfer_id: string }
        Returns: Json
      }
      get_public_legal_term: {
        Args: { p_term_type: Database["public"]["Enums"]["legal_term_type"] }
        Returns: Json
      }
      get_required_legal_terms: {
        Args: {
          p_flow?: string
          p_profile: Database["public"]["Enums"]["legal_term_profile"]
        }
        Returns: {
          acceptance_mode: Database["public"]["Enums"]["legal_acceptance_mode"]
          accepted: boolean
          accepted_at: string
          context_label: string
          requires_acceptance: boolean
          term_id: string
          term_type: Database["public"]["Enums"]["legal_term_type"]
          title: string
          version: string
        }[]
      }
      has_acceptance_for_current_term: {
        Args: {
          p_patient_id?: string
          p_professional_id?: string
          p_term_type: Database["public"]["Enums"]["legal_term_type"]
          p_user_id?: string
        }
        Returns: boolean
      }
      has_cycle_acceptance: {
        Args: {
          p_cycle_id: string
          p_term_type: Database["public"]["Enums"]["legal_term_type"]
        }
        Returns: boolean
      }
      has_pending_reaccept: {
        Args: { p_profile?: Database["public"]["Enums"]["legal_term_profile"] }
        Returns: boolean
      }
      has_pill_checkout_preview_access: {
        Args: { p_video_id: string }
        Returns: boolean
      }
      has_pill_plan_access: { Args: { p_plan_id: string }; Returns: boolean }
      has_pill_video_access: { Args: { p_video_id: string }; Returns: boolean }
      has_valid_acceptance: {
        Args: {
          p_patient_id: string
          p_term_types: Database["public"]["Enums"]["legal_term_type"][]
        }
        Returns: boolean
      }
      initiate_pause: {
        Args: {
          p_admin_decision?: string
          p_cycle_id: string
          p_justification?: string
          p_pause_type: Database["public"]["Enums"]["pause_type"]
        }
        Returns: string
      }
      is_assigned_pp: { Args: { p_patient_id: string }; Returns: boolean }
      is_pill_plan_gated: { Args: { p_plan_id: string }; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff_role: {
        Args: { p_roles: Database["public"]["Enums"]["user_role"][] }
        Returns: boolean
      }
      is_valid_reschedule_justification: {
        Args: {
          p_category: Database["public"]["Enums"]["reschedule_reason_category"]
        }
        Returns: boolean
      }
      issue_pos_ciclo_charge: { Args: { p_cycle_id: string }; Returns: string }
      match_substitute_professional: {
        Args: { p_session_id: string }
        Returns: string
      }
      normalize_cpf: { Args: { p_value: string }; Returns: string }
      normalize_cpf_cnpj: { Args: { p_value: string }; Returns: string }
      normalize_patient_level: {
        Args: { p_value: string }
        Returns: Database["public"]["Enums"]["patient_level"]
      }
      normalize_region_code: {
        Args: { p_value: string }
        Returns: Database["public"]["Enums"]["region_code"]
      }
      notify_patient_responsibles: {
        Args: {
          p_body: string
          p_patient_id: string
          p_payload?: Json
          p_title: string
          p_type: Database["public"]["Enums"]["notification_type"]
        }
        Returns: undefined
      }
      notify_professional_user: {
        Args: {
          p_body: string
          p_payload?: Json
          p_professional_id: string
          p_title: string
          p_type: Database["public"]["Enums"]["notification_type"]
        }
        Returns: undefined
      }
      nps_score_points: { Args: { p_score: number }; Returns: number }
      parse_excel_date: { Args: { p_value: string }; Returns: string }
      parse_import_boolean: {
        Args: { p_default?: boolean; p_value: string }
        Returns: boolean
      }
      patient_cancel_treatment_cycle: {
        Args: {
          p_attachment?: string
          p_cycle_id: string
          p_note?: string
          p_reason: string
        }
        Returns: string
      }
      patient_care_team_professional_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      patient_chat_confirm_presence: {
        Args: { p_session_id: string }
        Returns: Json
      }
      patient_chat_request_reschedule: {
        Args: { p_session_id: string }
        Returns: Json
      }
      patient_chat_unread_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      patient_complete_onboarding: {
        Args: {
          p_city_id?: string
          p_city_name?: string
          p_complement?: string
          p_neighborhood: string
          p_number: string
          p_patient_full_name: string
          p_postal_code: string
          p_responsible_phone: string
          p_state?: string
          p_street: string
        }
        Returns: Json
      }
      patient_confirm_session_presence: {
        Args: { p_session_id: string }
        Returns: Json
      }
      patient_confirm_slot: {
        Args: {
          p_choice_label?: string
          p_proposal_id: string
          p_slot_id: string
        }
        Returns: Json
      }
      patient_create_additional_patient: {
        Args: {
          p_city_id?: string
          p_city_name?: string
          p_complement?: string
          p_neighborhood?: string
          p_number?: string
          p_patient_full_name: string
          p_postal_code?: string
          p_responsible_phone?: string
          p_state?: string
          p_street?: string
          p_use_same_address_from_patient_id?: string
        }
        Returns: Json
      }
      patient_create_assessment_request_charge: {
        Args: {
          p_patient_id?: string
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
        }
        Returns: Json
      }
      patient_create_phil_checkout: {
        Args: {
          p_payment_method?: Database["public"]["Enums"]["payment_method"]
          p_product_slug: string
        }
        Returns: Json
      }
      patient_finalize_service_request_after_payment: {
        Args: { p_charge_id: string }
        Returns: Json
      }
      patient_get_onboarding_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      patient_get_or_create_chat_thread: {
        Args: { p_patient_id?: string }
        Returns: string
      }
      patient_get_service_status: {
        Args: { p_patient_id?: string }
        Returns: Json
      }
      patient_has_paid_assessment_fee: {
        Args: { p_patient_id: string }
        Returns: boolean
      }
      patient_join_waitlist: {
        Args: { p_notes?: string; p_patient_id?: string }
        Returns: Json
      }
      patient_list_assessments: {
        Args: { p_patient_id?: string }
        Returns: Json
      }
      patient_list_pending_scheduling_proposals: {
        Args: { p_demand_id?: string }
        Returns: Json
      }
      patient_list_professional_options: {
        Args: { p_cycle_id: string }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      patient_mark_chat_read: {
        Args: { p_thread_id?: string }
        Returns: undefined
      }
      patient_pay_active_cycle_early: {
        Args: { p_cycle_id: string }
        Returns: Json
      }
      patient_post_chat_message: {
        Args: {
          p_body: string
          p_payload?: Json
          p_template_code?: string
          p_thread_id: string
        }
        Returns: string
      }
      patient_prepare_service_request: {
        Args: {
          p_attendance_period: Database["public"]["Enums"]["patient_attendance_period"]
          p_birth_date: string
          p_birth_place?: string
          p_diagnostic_hypothesis: string
          p_gender?: Database["public"]["Enums"]["patient_gender"]
          p_marital_status?: Database["public"]["Enums"]["patient_marital_status"]
          p_patient_cpf: string
          p_patient_full_name: string
          p_patient_id?: string
          p_referral_source: Database["public"]["Enums"]["patient_referral_source"]
          p_responsible_cpf?: string
          p_responsible_full_name?: string
          p_terms_accepted?: boolean
        }
        Returns: Json
      }
      patient_reject_slot: {
        Args: { p_proposal_id: string; p_reason?: string }
        Returns: Json
      }
      patient_request_attendance: { Args: { p_notes?: string }; Returns: Json }
      patient_request_professional_change: {
        Args: {
          p_cycle_id: string
          p_preferred_professional_id?: string
          p_reason_code: string
          p_reason_text: string
        }
        Returns: Json
      }
      patient_request_reschedule: {
        Args: {
          p_certificate_storage_path?: string
          p_new_scheduled_at: string
          p_session_id: string
        }
        Returns: Json
      }
      patient_request_reschedule_to_pp: {
        Args: { p_attachment?: string; p_reason?: string; p_session_id: string }
        Returns: Json
      }
      patient_respond_reschedule_proposal:
        | {
            Args: {
              p_accept: boolean
              p_proposal_id: string
              p_slot_id?: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_accept: boolean
              p_choice_label?: string
              p_proposal_id: string
              p_slot_id?: string
            }
            Returns: Json
          }
      patient_respond_sub_offer: {
        Args: { p_accept: boolean; p_request_id: string }
        Returns: Json
      }
      patient_set_primary_address_coordinates: {
        Args: { p_latitude: number; p_longitude: number; p_patient_id?: string }
        Returns: undefined
      }
      patient_submit_service_request: {
        Args: {
          p_attendance_period: Database["public"]["Enums"]["patient_attendance_period"]
          p_birth_date: string
          p_diagnostic_hypothesis: string
          p_patient_cpf: string
          p_patient_full_name: string
          p_patient_id?: string
          p_referral_source: Database["public"]["Enums"]["patient_referral_source"]
          p_responsible_cpf?: string
          p_responsible_full_name?: string
          p_terms_accepted?: boolean
        }
        Returns: Json
      }
      patient_update_charge_payment_method: {
        Args: {
          p_charge_id: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
        }
        Returns: Json
      }
      pill_challenge_complete_day: {
        Args: {
          p_content_id: string
          p_day_index: number
          p_plan_id: string
          p_proof: string
          p_selfie_post_id?: string
        }
        Returns: Json
      }
      pill_challenge_day_started: {
        Args: { p_content_id?: string; p_day_index: number; p_plan_id: string }
        Returns: Json
      }
      pill_challenge_days_ready_to_unlock: {
        Args: { p_limit?: number }
        Returns: {
          completed_day: number
          email: string
          enrollment_id: string
          full_name: string
          next_day: number
          patient_id: string
          phone: string
          plan_id: string
          unlock_at: string
          user_id: string
        }[]
      }
      pill_challenge_ensure_enrollment: {
        Args: { p_plan_id: string }
        Returns: {
          created_at: string
          experience_type: string
          id: string
          patient_id: string
          plan_id: string
          started_at: string
          status: string
          timezone: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "larsanapill_challenge_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pill_challenge_lesson_access: {
        Args: { p_day_index: number; p_plan_id: string }
        Returns: Json
      }
      pill_challenge_start: { Args: { p_plan_id: string }; Returns: Json }
      pill_challenge_unlock_at: {
        Args: { p_completed_at: string; p_tz?: string }
        Returns: string
      }
      pill_find_auth_user_by_email: {
        Args: { p_email: string }
        Returns: string
      }
      pill_is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      pill_link_access_user: {
        Args: {
          p_email: string
          p_full_name: string
          p_patient_id: string
          p_phone?: string
          p_user_id: string
        }
        Returns: Json
      }
      pill_orders_needing_access_reminder: {
        Args: { p_hours?: number }
        Returns: {
          email: string
          full_name: string
          order_id: string
          patient_id: string
          phone: string
          user_id: string
        }[]
      }
      pill_publish_legal_document: {
        Args: { p_body_md: string; p_slug: string; p_title: string }
        Returns: string
      }
      pill_resolve_guest_patient: {
        Args: {
          p_cpf: string
          p_email: string
          p_full_name: string
          p_phone?: string
        }
        Returns: string
      }
      pp_can_see_demand: {
        Args: { p_demand_id: string; p_professional_id: string }
        Returns: boolean
      }
      pp_can_view_open_demand_patient: {
        Args: { p_patient_id: string }
        Returns: boolean
      }
      pp_demand_preference_score: {
        Args: { p_demand_id: string; p_professional_id: string }
        Returns: number
      }
      pp_finalize_assessment: {
        Args: { p_assessment_id: string }
        Returns: Json
      }
      pp_is_operational_regular: {
        Args: { p_professional_id: string }
        Returns: boolean
      }
      pp_nps_score: { Args: { p_professional_id: string }; Returns: number }
      pp_passes_academy_gate: {
        Args: {
          p_gate_target: Database["public"]["Enums"]["academy_gate_target"]
        }
        Returns: boolean
      }
      pp_passes_academy_gate_for_professional: {
        Args: {
          p_gate_target: Database["public"]["Enums"]["academy_gate_target"]
          p_professional_id: string
        }
        Returns: boolean
      }
      pp_place_patient_reschedule: {
        Args: { p_request_id: string; p_scheduled_at: string }
        Returns: Json
      }
      pp_register_fixed_cycle_schedule: {
        Args: { p_demand_id: string; p_slots: Json }
        Returns: Json
      }
      pp_request_reschedule: {
        Args: { p_new_scheduled_at: string; p_session_id: string }
        Returns: Json
      }
      pp_reschedule_after_sub_rejection: {
        Args: { p_new_scheduled_at: string; p_request_id: string }
        Returns: Json
      }
      pp_reschedule_session: {
        Args: { p_new_scheduled_at: string; p_session_id: string }
        Returns: Json
      }
      pp_session_check_in: { Args: { p_session_id: string }; Returns: Json }
      pp_session_check_out: { Args: { p_session_id: string }; Returns: Json }
      pp_submit_reschedule_availability: {
        Args: { p_request_id: string; p_slots: Json }
        Returns: Json
      }
      pp_update_live_location: {
        Args: { p_lat: number; p_lng: number }
        Returns: undefined
      }
      pp_weekly_scheduled_session_count: {
        Args: { p_professional_id: string; p_week_start: string }
        Returns: number
      }
      process_account_deletions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      process_session_24h_chat_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      process_session_presence_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      professional_has_retained_history: {
        Args: { p_professional_id: string }
        Returns: boolean
      }
      proposal_frequency_options: {
        Args: { p_proposed_frequency: number }
        Returns: number[]
      }
      push_patient_scheduling_choice_to_chat: {
        Args: {
          p_body: string
          p_patient_id: string
          p_payload?: Json
          p_proposal_id: string
          p_template_code: string
        }
        Returns: undefined
      }
      push_patient_sub_choice_to_chat: {
        Args: {
          p_body: string
          p_patient_id: string
          p_payload?: Json
          p_request_id: string
          p_template_code: string
        }
        Returns: undefined
      }
      push_scheduling_confirmation_to_patient_chat: {
        Args: {
          p_patient_id: string
          p_proposal_id: string
          p_proposal_type?: Database["public"]["Enums"]["scheduling_proposal_type"]
          p_session_id?: string
          p_slot_starts_at: string
        }
        Returns: undefined
      }
      push_scheduling_proposal_to_patient_chat: {
        Args: { p_patient_id: string; p_proposal_id: string }
        Returns: undefined
      }
      push_scheduling_rejection_to_patient_chat: {
        Args: { p_patient_id: string; p_proposal_id: string; p_reason?: string }
        Returns: undefined
      }
      push_session_reminder_to_patient_chat: {
        Args: { p_session_id: string }
        Returns: number
      }
      push_sub_confirmation_to_patient_chat: {
        Args: {
          p_accepted: boolean
          p_patient_id: string
          p_request_id: string
          p_scheduled_at: string
          p_session_id: string
        }
        Returns: undefined
      }
      push_sub_offer_to_patient_chat: {
        Args: { p_reason?: string; p_request_id: string }
        Returns: number
      }
      push_substitute_notice_to_patient_chat: {
        Args: {
          p_body: string
          p_patient_id: string
          p_request_id: string
          p_session_id: string
          p_template_code: string
        }
        Returns: undefined
      }
      recalculate_pp_patente: {
        Args: { p_professional_id: string }
        Returns: Database["public"]["Enums"]["pp_patente"]
      }
      reconcile_patient_by_cpf_for_user: {
        Args: { p_cpf: string; p_current_patient_id: string }
        Returns: string
      }
      record_cycle_legal_acceptances: {
        Args: {
          p_accept_anexo_i?: boolean
          p_accept_anexo_ii?: boolean
          p_cycle_id: string
        }
        Returns: Json
      }
      record_demand_commercial_snapshot: {
        Args: {
          p_base_amount_cents?: number
          p_demand_id: string
          p_patente?: string
          p_repasse_pct?: number
        }
        Returns: string
      }
      record_legal_acceptance: {
        Args: {
          p_context_id?: string
          p_context_type?: Database["public"]["Enums"]["legal_acceptance_context"]
          p_cycle_snapshot?: Json
          p_ip_address?: unknown
          p_patient_id?: string
          p_professional_id?: string
          p_term_type: Database["public"]["Enums"]["legal_term_type"]
          p_user_agent?: string
        }
        Returns: string
      }
      record_patient_representation: {
        Args: {
          p_kind: Database["public"]["Enums"]["patient_representation_kind"]
          p_patient_id?: string
          p_scope_description?: string
          p_term_type: Database["public"]["Enums"]["legal_term_type"]
        }
        Returns: string
      }
      record_pp_term_acceptances: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      region_has_patient_service: {
        Args: { p_region_id: string }
        Returns: boolean
      }
      register_pp_referral_on_signup: {
        Args: { p_referral_code: string; p_referred_professional_id: string }
        Returns: string
      }
      register_reschedule: {
        Args: {
          p_new_scheduled_at?: string
          p_reason_category?: Database["public"]["Enums"]["reschedule_reason_category"]
          p_reason_text?: string
          p_session_id: string
          p_warning_acknowledged?: boolean
        }
        Returns: Json
      }
      replicate_session_schedule: {
        Args: { p_anchor_session_id: string; p_cycle_id: string }
        Returns: Json
      }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      request_client_ip: { Args: Record<PropertyKey, never>; Returns: unknown }
      request_user_agent: { Args: Record<PropertyKey, never>; Returns: string }
      reset_pp_patent_journey: {
        Args: { p_professional_id: string }
        Returns: undefined
      }
      resolve_cycle_split_percentages: {
        Args: { p_cycle_id: string }
        Returns: {
          larsana_percent: number
          pp_percent: number
        }[]
      }
      resolve_demand_technical_category: {
        Args: { p_demand_id: string }
        Returns: Database["public"]["Enums"]["pp_technical_category"]
      }
      resolve_demand_type: {
        Args: { p_patient_id: string }
        Returns: Database["public"]["Enums"]["demand_type"]
      }
      resolve_patente_from_points: {
        Args: { p_points: number }
        Returns: Database["public"]["Enums"]["pp_patente"]
      }
      resolve_patient_id_for_user: {
        Args: { p_patient_id?: string }
        Returns: string
      }
      resolve_pp_percent_from_patente: {
        Args: { p_patente: Database["public"]["Enums"]["pp_patente"] }
        Returns: number
      }
      resolve_public_signup_role: {
        Args: { p_requested: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      resolve_sub_session_split_percentages: {
        Args: { p_cycle_id: string; p_substitute_professional_id: string }
        Returns: {
          larsana_percent: number
          pp_percent: number
        }[]
      }
      resume_treatment: {
        Args: { p_pause_event_id: string }
        Returns: undefined
      }
      revert_unclaimed_substitute_sessions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      review_assessment_level_change: {
        Args: {
          p_admin_notes?: string
          p_assessment_id: string
          p_decision: Database["public"]["Enums"]["assessment_level_review_status"]
        }
        Returns: undefined
      }
      review_cardiorrespiratory_habilitation: {
        Args: {
          p_admin_notes?: string
          p_new_status: Database["public"]["Enums"]["cardiorrespiratory_habilitation_status"]
          p_professional_id: string
        }
        Returns: undefined
      }
      revoke_pill_order_from_wiapy: {
        Args: { p_reason?: string; p_wiapy_payment_id: string }
        Returns: Json
      }
      scale_session_count_for_frequency: {
        Args: {
          p_chosen_frequency: number
          p_proposed_frequency: number
          p_proposed_sessions: number
        }
        Returns: number
      }
      send_assessment_proposal: {
        Args: { p_assessment_id: string }
        Returns: Json
      }
      session_hours_until: {
        Args: { p_reference?: string; p_scheduled_at: string }
        Returns: number
      }
      session_schedule_day_offset: {
        Args: { p_days_between: number; p_sessions_after_anchor: number }
        Returns: number
      }
      simulate_assessment_repasse_wallet: {
        Args: { p_repasse_id: string }
        Returns: Json
      }
      simulate_charge_payment: { Args: { p_charge_id: string }; Returns: Json }
      simulate_sub_repasse_wallet: {
        Args: { p_repasse_id: string }
        Returns: Json
      }
      simulate_transfer_wallet: {
        Args: { p_transfer_id: string }
        Returns: Json
      }
      staff_reject_assessment_repasse_invoice: {
        Args: { p_notes?: string; p_repasse_id: string }
        Returns: Json
      }
      staff_reject_transfer_invoice: {
        Args: { p_notes?: string; p_transfer_id: string }
        Returns: Json
      }
      staff_validate_assessment_repasse_invoice: {
        Args: { p_repasse_id: string }
        Returns: Json
      }
      staff_validate_transfer_invoice: {
        Args: { p_transfer_id: string }
        Returns: Json
      }
      submit_pp_assessment_repasse_invoice: {
        Args: {
          p_file_name?: string
          p_repasse_id: string
          p_storage_path: string
        }
        Returns: undefined
      }
      submit_pp_availability: {
        Args: { p_demand_id: string; p_slots: Json }
        Returns: Json
      }
      submit_pp_credentialing: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      submit_pp_transfer_invoice: {
        Args: {
          p_file_name: string
          p_storage_path: string
          p_transfer_id: string
        }
        Returns: undefined
      }
      sum_session_adjustments_for_cycle: {
        Args: { p_cycle_id: string }
        Returns: {
          total_larsana_cents: number
          total_pp_cents: number
          total_refund_cents: number
        }[]
      }
      sum_sub_pp_repasses_for_cycle: {
        Args: { p_cycle_id: string }
        Returns: number
      }
      try_auto_close_cycle_financially: {
        Args: { p_cycle_id: string }
        Returns: string
      }
      update_platform_settings: {
        Args: {
          p_assessment_fee_cents: number
          p_assessment_pp_share_cents: number
          p_early_cycle_discount_pct: number
          p_late_fine_pct: number
          p_late_interest_pct_month: number
          p_max_weekly_sessions_pp: number
        }
        Returns: undefined
      }
    }
    Enums: {
      academy_audience: "pp" | "paciente"
      academy_content_type:
        | "video"
        | "pdf"
        | "richtext"
        | "quiz"
        | "exercise_steps"
        | "ebook"
      academy_enrollment_status: "not_started" | "in_progress" | "completed"
      academy_gate_preset:
        | "optional"
        | "soft_m1m3"
        | "full_m1m5"
        | "demands_m5_only"
        | "credenciamento_m5"
        | "phil_onboarding"
        | "custom"
      academy_gate_target:
        | "demands"
        | "credenciamento_ativo"
        | "paciente_p1"
        | "paciente_pagamento"
      academy_requirement_type: "full_course" | "modules" | "lessons" | "none"
      alert_severity: "info" | "warning" | "critical"
      alert_type:
        | "cobranca_vencida"
        | "contrato_pendente"
        | "prontuario_incompleto_24h"
        | "avaliacao_sem_resposta_5d"
        | "nps_baixo_consecutivo"
        | "demanda_alocada"
      assessment_level_review_status:
        | "nao_aplicavel"
        | "pendente"
        | "aprovado"
        | "rejeitado"
      assessment_status:
        | "avaliacao_feita"
        | "proposta_enviada"
        | "em_analise"
        | "respondida_sim"
        | "respondida_nao"
        | "vencida"
        | "cancelada"
      cardiorrespiratory_habilitation_status:
        | "nao_solicitado"
        | "em_analise"
        | "habilitado"
        | "nao_habilitado"
        | "suspenso"
      cardiorrespiratory_request_basis:
        | "certificado"
        | "experiencia"
        | "certificado_e_experiencia"
        | "analise_larsana"
      charge_kind:
        | "cycle"
        | "assessment_request"
        | "assessment_fee"
        | "pill_product"
      contract_status:
        | "rascunho"
        | "gerado"
        | "pendente_aceite"
        | "assinado"
        | "aprovado"
        | "cancelado"
      council_type: "CREFITO" | "COREN"
      credentialing_status:
        | "rascunho"
        | "documentos_pendentes"
        | "termos_pendentes"
        | "contrato_pendente"
        | "aguardando_aprovacao"
        | "ativo"
        | "inativo"
        | "descredenciado"
      cycle_payment_timing: "antecipado" | "pos_ciclo"
      cycle_status:
        | "rascunho"
        | "aguardando_pagamento"
        | "ativo"
        | "encerrado"
        | "cancelado"
        | "em_pausa"
        | "em_analise"
        | "fechado_financeiramente"
      demand_request_source: "gestao" | "paciente_app"
      demand_response_type: "accepted" | "declined"
      demand_status: "aberta" | "alocada" | "cancelada"
      demand_type: "avaliacao" | "continuidade" | "substituicao"
      family_response: "SIM" | "NAO"
      financial_ledger_entry_type:
        | "pp_held"
        | "pp_release"
        | "larsana_commission"
        | "operational_fee"
        | "refund"
        | "session_cancel_refund"
        | "session_cancel_pp_release"
        | "session_cancel_larsana"
        | "session_late_reschedule_charge"
        | "session_late_reschedule_pp"
        | "session_late_reschedule_larsana"
        | "sub_session_pp_release"
      legal_acceptance_context:
        | "registration"
        | "onboarding"
        | "credentialing"
        | "cycle"
        | "demand"
        | "session"
        | "reaccept"
      legal_acceptance_mode: "express" | "awareness" | "contextual"
      legal_term_profile: "pp" | "paciente" | "publico"
      legal_term_status: "vigente" | "inativo" | "rascunho"
      legal_term_type:
        | "TERMO_ADESAO"
        | "DIRETRIZES"
        | "LGPD"
        | "DIRETRIZES_PP"
        | "LGPD_PP"
        | "CONTRATO_INTERMEDIACAO"
        | "TERMO_CONSENTIMENTO"
        | "TERMO_USO_PP"
        | "ANEXO_I_COMERCIAL_PP"
        | "ANEXO_II_OPERACIONAL_PP"
        | "ANEXO_III_CATEGORIAS_PP"
        | "ANEXO_IV_SIGILO_PP"
        | "CONTRATO_PARCERIA_PP"
        | "ANEXO_I_COMERCIAL_PACIENTE"
        | "ANEXO_II_CANCELAMENTO_PACIENTE"
        | "ANEXO_III_ESCOPO_PACIENTE"
        | "TCLE_FISIO"
        | "AUTORIZACAO_FAMILIAR"
        | "REPRESENTACAO_LEGAL"
        | "AVISO_DADOS_SAUDE"
        | "POLITICA_COOKIES"
      lgpd_request_status: "pendente" | "em_analise" | "concluido" | "rejeitado"
      lgpd_request_type: "portabilidade" | "revogacao" | "exclusao" | "acesso"
      medical_record_type: "avaliacao" | "evolucao" | "alta"
      notification_type:
        | "avaliacao_resposta"
        | "repasse_liberado"
        | "prontuario_alerta"
        | "cobranca"
        | "proposta"
        | "nps"
        | "credenciamento"
        | "geral"
        | "academy_reminder"
        | "academy_course_completed"
        | "agendamento"
        | "remarcacao"
        | "agendamento_confirmado"
        | "remarcacao_pendente_aceite"
        | "sub_oferta"
        | "sub_confirmado"
        | "sub_recusado"
        | "nps_sessao"
      nps_rated_entity_type: "professional" | "patient" | "platform"
      nps_rater_type: "paciente" | "pp"
      patient_attendance_period: "MANHA" | "TARDE" | "NOITE" | "INDIFERENTE"
      patient_care_status:
        | "ATIVO"
        | "PAUSA"
        | "PAUSA_JUSTIFICADA"
        | "PAUSA_SOLICITADA_PACIENTE"
        | "ALTA"
        | "OBITO"
        | "CANCELADO"
      patient_document_type:
        | "RG"
        | "LAUDO"
        | "EXAME"
        | "OUTRO"
        | "ATESTADO_REMARCACAO"
      patient_gender: "FEMININO" | "MASCULINO" | "OUTRO" | "NAO_INFORMADO"
      patient_level: "N1" | "N2" | "N3" | "VALOR_SOCIAL"
      patient_marital_status:
        | "SOLTEIRO"
        | "CASADO"
        | "DIVORCIADO"
        | "VIUVO"
        | "UNIAO_ESTAVEL"
        | "NAO_INFORMADO"
      patient_receipt_kind: "intermediacao" | "pp_prestacao"
      patient_referral_source:
        | "INDICACAO"
        | "GOOGLE"
        | "INSTAGRAM"
        | "FACEBOOK"
        | "OUTROS"
      patient_representation_kind:
        | "account_holder"
        | "family_contact"
        | "legal_representative"
      patient_sex: "M" | "F" | "OUTRO"
      patient_waitlist_status:
        | "pendente"
        | "contatado"
        | "convertido"
        | "cancelado"
      pause_type:
        | "none"
        | "justified"
        | "unjustified"
        | "professional_or_operation_issue"
      payment_method: "PIX" | "BOLETO" | "CREDIT_CARD"
      payment_status: "pendente" | "pago" | "vencido" | "cancelado"
      person_type: "PF" | "PJ"
      pp_class: "BRONZE" | "PRATA" | "OURO"
      pp_patente: "ALUMINIO" | "BRONZE" | "PRATA" | "OURO"
      pp_referral_status: "pendente" | "confirmada" | "expirada"
      pp_technical_category:
        | "ortopedico"
        | "pos_operatorio"
        | "neurologico"
        | "idoso_gerontologia"
        | "funcional_condicionamento"
        | "pediatrico_geral"
        | "cardiorrespiratoria"
        | "atendimento_unico"
      profession_type: "FISIO" | "NUTI" | "MED" | "CUID" | "FONO"
      professional_document_type:
        | "RG_CNH"
        | "COUNCIL_CARD"
        | "CRIMINAL_BACKGROUND"
        | "CERTIFICATE"
        | "SIGNED_CONTRACT_PDF"
        | "VISIT_CARD_PHOTO"
        | "CARDIO_CERTIFICATE"
        | "CARDIO_EXPERIENCE_PROOF"
        | "CARDIO_CV"
        | "CARDIO_PROFESSIONAL_DECLARATION"
        | "CARDIO_OTHER"
      refund_status:
        | "nao_aplicavel"
        | "calculado"
        | "pendente"
        | "executado"
        | "falhou"
      region_code: "A" | "B" | "C"
      reschedule_initiated_by: "paciente" | "pp" | "staff"
      reschedule_reason_category:
        | "saude"
        | "internacao"
        | "problema_fisio"
        | "horario"
        | "familiar"
        | "outro"
      reschedule_request_status:
        | "pending_patient"
        | "patient_accepted"
        | "patient_rejected"
        | "sub_offered"
        | "sub_accepted"
        | "sub_rejected"
        | "pp_reschedule_window"
        | "completed"
        | "expired"
        | "cancelled"
        | "awaiting_pp_slots"
      reschedule_window_type: "on_time" | "late"
      scheduling_proposal_status:
        | "pendente"
        | "confirmado"
        | "recusado"
        | "expirado"
      scheduling_proposal_type: "avaliacao" | "continuidade" | "remarcacao"
      session_status:
        | "prevista"
        | "realizada"
        | "falta"
        | "remarcada"
        | "intercorrencia"
        | "cancelada_sem_justificativa"
      ticket_status: "aberto" | "em_andamento" | "resolvido" | "fechado"
      transfer_status:
        | "aguardando_nf"
        | "aguardando_validacao"
        | "liberado"
        | "transferido"
        | "falhou"
        | "cancelado"
      user_role: "admin" | "financeiro" | "gestao" | "pp" | "paciente"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      academy_audience: ["pp", "paciente"],
      academy_content_type: [
        "video",
        "pdf",
        "richtext",
        "quiz",
        "exercise_steps",
        "ebook",
      ],
      academy_enrollment_status: ["not_started", "in_progress", "completed"],
      academy_gate_preset: [
        "optional",
        "soft_m1m3",
        "full_m1m5",
        "demands_m5_only",
        "credenciamento_m5",
        "phil_onboarding",
        "custom",
      ],
      academy_gate_target: [
        "demands",
        "credenciamento_ativo",
        "paciente_p1",
        "paciente_pagamento",
      ],
      academy_requirement_type: ["full_course", "modules", "lessons", "none"],
      alert_severity: ["info", "warning", "critical"],
      alert_type: [
        "cobranca_vencida",
        "contrato_pendente",
        "prontuario_incompleto_24h",
        "avaliacao_sem_resposta_5d",
        "nps_baixo_consecutivo",
        "demanda_alocada",
      ],
      assessment_level_review_status: [
        "nao_aplicavel",
        "pendente",
        "aprovado",
        "rejeitado",
      ],
      assessment_status: [
        "avaliacao_feita",
        "proposta_enviada",
        "em_analise",
        "respondida_sim",
        "respondida_nao",
        "vencida",
        "cancelada",
      ],
      cardiorrespiratory_habilitation_status: [
        "nao_solicitado",
        "em_analise",
        "habilitado",
        "nao_habilitado",
        "suspenso",
      ],
      cardiorrespiratory_request_basis: [
        "certificado",
        "experiencia",
        "certificado_e_experiencia",
        "analise_larsana",
      ],
      charge_kind: [
        "cycle",
        "assessment_request",
        "assessment_fee",
        "pill_product",
      ],
      contract_status: [
        "rascunho",
        "gerado",
        "pendente_aceite",
        "assinado",
        "aprovado",
        "cancelado",
      ],
      council_type: ["CREFITO", "COREN"],
      credentialing_status: [
        "rascunho",
        "documentos_pendentes",
        "termos_pendentes",
        "contrato_pendente",
        "aguardando_aprovacao",
        "ativo",
        "inativo",
        "descredenciado",
      ],
      cycle_payment_timing: ["antecipado", "pos_ciclo"],
      cycle_status: [
        "rascunho",
        "aguardando_pagamento",
        "ativo",
        "encerrado",
        "cancelado",
        "em_pausa",
        "em_analise",
        "fechado_financeiramente",
      ],
      demand_request_source: ["gestao", "paciente_app"],
      demand_response_type: ["accepted", "declined"],
      demand_status: ["aberta", "alocada", "cancelada"],
      demand_type: ["avaliacao", "continuidade", "substituicao"],
      family_response: ["SIM", "NAO"],
      financial_ledger_entry_type: [
        "pp_held",
        "pp_release",
        "larsana_commission",
        "operational_fee",
        "refund",
        "session_cancel_refund",
        "session_cancel_pp_release",
        "session_cancel_larsana",
        "session_late_reschedule_charge",
        "session_late_reschedule_pp",
        "session_late_reschedule_larsana",
        "sub_session_pp_release",
      ],
      legal_acceptance_context: [
        "registration",
        "onboarding",
        "credentialing",
        "cycle",
        "demand",
        "session",
        "reaccept",
      ],
      legal_acceptance_mode: ["express", "awareness", "contextual"],
      legal_term_profile: ["pp", "paciente", "publico"],
      legal_term_status: ["vigente", "inativo", "rascunho"],
      legal_term_type: [
        "TERMO_ADESAO",
        "DIRETRIZES",
        "LGPD",
        "DIRETRIZES_PP",
        "LGPD_PP",
        "CONTRATO_INTERMEDIACAO",
        "TERMO_CONSENTIMENTO",
        "TERMO_USO_PP",
        "ANEXO_I_COMERCIAL_PP",
        "ANEXO_II_OPERACIONAL_PP",
        "ANEXO_III_CATEGORIAS_PP",
        "ANEXO_IV_SIGILO_PP",
        "CONTRATO_PARCERIA_PP",
        "ANEXO_I_COMERCIAL_PACIENTE",
        "ANEXO_II_CANCELAMENTO_PACIENTE",
        "ANEXO_III_ESCOPO_PACIENTE",
        "TCLE_FISIO",
        "AUTORIZACAO_FAMILIAR",
        "REPRESENTACAO_LEGAL",
        "AVISO_DADOS_SAUDE",
        "POLITICA_COOKIES",
      ],
      lgpd_request_status: ["pendente", "em_analise", "concluido", "rejeitado"],
      lgpd_request_type: ["portabilidade", "revogacao", "exclusao", "acesso"],
      medical_record_type: ["avaliacao", "evolucao", "alta"],
      notification_type: [
        "avaliacao_resposta",
        "repasse_liberado",
        "prontuario_alerta",
        "cobranca",
        "proposta",
        "nps",
        "credenciamento",
        "geral",
        "academy_reminder",
        "academy_course_completed",
        "agendamento",
        "remarcacao",
        "agendamento_confirmado",
        "remarcacao_pendente_aceite",
        "sub_oferta",
        "sub_confirmado",
        "sub_recusado",
        "nps_sessao",
      ],
      nps_rated_entity_type: ["professional", "patient", "platform"],
      nps_rater_type: ["paciente", "pp"],
      patient_attendance_period: ["MANHA", "TARDE", "NOITE", "INDIFERENTE"],
      patient_care_status: [
        "ATIVO",
        "PAUSA",
        "PAUSA_JUSTIFICADA",
        "PAUSA_SOLICITADA_PACIENTE",
        "ALTA",
        "OBITO",
        "CANCELADO",
      ],
      patient_document_type: [
        "RG",
        "LAUDO",
        "EXAME",
        "OUTRO",
        "ATESTADO_REMARCACAO",
      ],
      patient_gender: ["FEMININO", "MASCULINO", "OUTRO", "NAO_INFORMADO"],
      patient_level: ["N1", "N2", "N3", "VALOR_SOCIAL"],
      patient_marital_status: [
        "SOLTEIRO",
        "CASADO",
        "DIVORCIADO",
        "VIUVO",
        "UNIAO_ESTAVEL",
        "NAO_INFORMADO",
      ],
      patient_receipt_kind: ["intermediacao", "pp_prestacao"],
      patient_referral_source: [
        "INDICACAO",
        "GOOGLE",
        "INSTAGRAM",
        "FACEBOOK",
        "OUTROS",
      ],
      patient_representation_kind: [
        "account_holder",
        "family_contact",
        "legal_representative",
      ],
      patient_sex: ["M", "F", "OUTRO"],
      patient_waitlist_status: [
        "pendente",
        "contatado",
        "convertido",
        "cancelado",
      ],
      pause_type: [
        "none",
        "justified",
        "unjustified",
        "professional_or_operation_issue",
      ],
      payment_method: ["PIX", "BOLETO", "CREDIT_CARD"],
      payment_status: ["pendente", "pago", "vencido", "cancelado"],
      person_type: ["PF", "PJ"],
      pp_class: ["BRONZE", "PRATA", "OURO"],
      pp_patente: ["ALUMINIO", "BRONZE", "PRATA", "OURO"],
      pp_referral_status: ["pendente", "confirmada", "expirada"],
      pp_technical_category: [
        "ortopedico",
        "pos_operatorio",
        "neurologico",
        "idoso_gerontologia",
        "funcional_condicionamento",
        "pediatrico_geral",
        "cardiorrespiratoria",
        "atendimento_unico",
      ],
      profession_type: ["FISIO", "NUTI", "MED", "CUID", "FONO"],
      professional_document_type: [
        "RG_CNH",
        "COUNCIL_CARD",
        "CRIMINAL_BACKGROUND",
        "CERTIFICATE",
        "SIGNED_CONTRACT_PDF",
        "VISIT_CARD_PHOTO",
        "CARDIO_CERTIFICATE",
        "CARDIO_EXPERIENCE_PROOF",
        "CARDIO_CV",
        "CARDIO_PROFESSIONAL_DECLARATION",
        "CARDIO_OTHER",
      ],
      refund_status: [
        "nao_aplicavel",
        "calculado",
        "pendente",
        "executado",
        "falhou",
      ],
      region_code: ["A", "B", "C"],
      reschedule_initiated_by: ["paciente", "pp", "staff"],
      reschedule_reason_category: [
        "saude",
        "internacao",
        "problema_fisio",
        "horario",
        "familiar",
        "outro",
      ],
      reschedule_request_status: [
        "pending_patient",
        "patient_accepted",
        "patient_rejected",
        "sub_offered",
        "sub_accepted",
        "sub_rejected",
        "pp_reschedule_window",
        "completed",
        "expired",
        "cancelled",
        "awaiting_pp_slots",
      ],
      reschedule_window_type: ["on_time", "late"],
      scheduling_proposal_status: [
        "pendente",
        "confirmado",
        "recusado",
        "expirado",
      ],
      scheduling_proposal_type: ["avaliacao", "continuidade", "remarcacao"],
      session_status: [
        "prevista",
        "realizada",
        "falta",
        "remarcada",
        "intercorrencia",
        "cancelada_sem_justificativa",
      ],
      ticket_status: ["aberto", "em_andamento", "resolvido", "fechado"],
      transfer_status: [
        "aguardando_nf",
        "aguardando_validacao",
        "liberado",
        "transferido",
        "falhou",
        "cancelado",
      ],
      user_role: ["admin", "financeiro", "gestao", "pp", "paciente"],
    },
  },
} as const
