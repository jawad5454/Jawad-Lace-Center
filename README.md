      - name: Unpack zip into repo
        run: |
          unzip -o project.zip -d .
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add -A
          git commit -m "Extract zip into project files" || true
          git push origin HEAD:main
