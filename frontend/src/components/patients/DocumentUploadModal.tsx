import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CrudModal } from '@/components/crud/CrudModal'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { FormActions } from '@/components/crud/FormActions'
import { patientDocumentTypeLabels } from '@/constants/labels'
import { useUploadPatientDocument } from '@/hooks/mutations/usePatientSubMutations'
import { defaultVisibleToPpForDocumentType } from '@/services/patients'
import type { Tables } from '@/types/database'

const schema = z.object({
  document_type: z.enum(['RG', 'LAUDO', 'EXAME', 'OUTRO']),
  visible_to_pp: z.boolean(),
})

type DocumentUploadMode = 'admin' | 'pp' | 'paciente'

interface DocumentUploadModalProps {
  patientId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: DocumentUploadMode
}

export function DocumentUploadModal({
  patientId,
  open,
  onOpenChange,
  mode = 'admin',
}: DocumentUploadModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const mutation = useUploadPatientDocument(patientId)
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { document_type: 'EXAME', visible_to_pp: true },
  })

  const documentType = useWatch({ control: form.control, name: 'document_type' })
  const isPpMode = mode === 'pp'
  const isPersonalDoc = documentType === 'RG'

  useEffect(() => {
    if (!open) return
    form.reset({ document_type: 'EXAME', visible_to_pp: true })
    setFile(null)
    setFileInputKey((k) => k + 1)
  }, [open, form])

  const allowedTypeEntries = Object.entries(patientDocumentTypeLabels).filter(
    ([key]) => !isPpMode || key !== 'RG',
  )

  return (
    <CrudModal
      open={open}
      onOpenChange={onOpenChange}
      title={isPpMode ? 'Enviar exame ou laudo' : 'Enviar documento'}
      description={
        isPpMode
          ? 'Anexe exames, laudos ou documentos importantes para compor o caso do paciente.'
          : undefined
      }
      size="sm"
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(async (values) => {
            if (!file) {
              form.setError('document_type', { message: 'Selecione um arquivo' })
              return
            }
            const docType = values.document_type as Tables<'patient_documents'>['document_type']
            await mutation.mutateAsync({
              file,
              document_type: docType,
              visible_to_pp: isPpMode ? true : docType === 'RG' ? false : values.visible_to_pp,
            })
            setFile(null)
            setFileInputKey((k) => k + 1)
            form.reset({ document_type: 'EXAME', visible_to_pp: true })
            onOpenChange(false)
          })}
          className="space-y-4"
        >
          <FormField
            control={form.control}
            name="document_type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo</FormLabel>
                <Select
                  onValueChange={(nextType) => {
                    field.onChange(nextType)
                    form.setValue(
                      'visible_to_pp',
                      isPpMode
                        ? true
                        : defaultVisibleToPpForDocumentType(
                            nextType as Tables<'patient_documents'>['document_type'],
                          ),
                    )
                  }}
                  value={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {allowedTypeEntries.map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          {!isPpMode ? (
            <FormField
              control={form.control}
              name="visible_to_pp"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-3 space-y-0 rounded-lg border border-border px-3 py-2.5">
                  <div className="space-y-0.5">
                    <FormLabel className={isPersonalDoc ? 'text-muted-foreground' : 'cursor-pointer'}>
                      Visível para o profissional (PP)
                    </FormLabel>
                    <p className="text-xs text-muted-foreground">
                      {isPersonalDoc
                        ? 'Documentos pessoais (RG) nunca são exibidos para o profissional.'
                        : mode === 'paciente'
                          ? 'Permite que o fisioterapeuta responsável visualize este exame/laudo durante o atendimento.'
                          : 'Exames, laudos e documentos úteis ao tratamento ficam acessíveis no portal do PP.'}
                    </p>
                  </div>
                  <FormControl>
                    <Switch
                      checked={isPersonalDoc ? false : Boolean(field.value)}
                      disabled={isPersonalDoc}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          ) : null}
          <FormItem>
            <FormLabel>Arquivo (PDF, JPEG, PNG — máx. 10 MB)</FormLabel>
            <FormControl>
              <Input
                key={fileInputKey}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </FormControl>
          </FormItem>
          <FormActions
            onCancel={() => onOpenChange(false)}
            isSubmitting={mutation.isPending}
            submitLabel="Enviar"
          />
        </form>
      </Form>
    </CrudModal>
  )
}
